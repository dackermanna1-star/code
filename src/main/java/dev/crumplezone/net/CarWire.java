package dev.crumplezone.net;

import dev.crumplezone.physics.Lattice;
import dev.crumplezone.physics.Pose;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Wheel;
import dev.crumplezone.vehicle.VehicleCatalog;
import io.netty.buffer.Unpooled;
import net.minecraft.network.FriendlyByteBuf;
import org.joml.Matrix3f;
import org.joml.Quaternionf;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Turns the motion of a soft body into packets and back. A frame is a rigid pose plus node positions in that pose's
 * frame, in whole millimetres. A car that is merely driving barely changes its shape, so usually only the four hubs
 * and a handful of nodes travel; a car that is hitting something sends all of itself sixty times a second.
 */
public final class CarWire {
	public static final int FRAMES = 3;
	public static final int WHEEL_FLOATS = 6;
	private static final double UNIT = 1000;

	private CarWire() {
	}

	public static final class Frame {
		/** In server ticks. */
		public double time;
		public double x;
		public double y;
		public double z;
		public final Quaternionf rotation = new Quaternionf();
		/** Millimetres, x y z per node. Shared between frames that do not differ; never written to afterwards. */
		public short[] nodes;
		/** Per wheel: axle direction in the car's frame, roll angle, roll speed, squash. */
		public float[] wheels;
	}

	/** Server side: records frames while the solver runs and encodes them afterwards. */
	public static final class Encoder {
		private final SoftBody body;
		private final short[] sent;
		private final short[][] taken = new short[FRAMES][];
		private final double[][] pose = new double[FRAMES][12];
		private final float[][] wheels = new float[FRAMES][];
		private final Matrix3f matrix = new Matrix3f();
		private final Quaternionf rotation = new Quaternionf();
		private int frames;

		public Encoder(SoftBody body) {
			this.body = body;
			this.sent = new short[body.n * 3];
			for (int i = 0; i < FRAMES; i++) {
				taken[i] = new short[body.n * 3];
				wheels[i] = new float[body.wheels.length * WHEEL_FLOATS];
			}
			baseline();
		}

		/** Makes the current shape the one that new watchers start from. */
		public void baseline() {
			frames = 0;
			capture();
			System.arraycopy(taken[0], 0, sent, 0, sent.length);
		}

		public void begin() {
			frames = 0;
		}

		public void capture() {
			if (frames == FRAMES) {
				frames--;
			}
			double[] p = pose[frames];
			Pose.of(body, p);
			short[] out = taken[frames];
			for (int i : body.active) {
				double x = body.px[i] - p[0];
				double y = body.py[i] - p[1];
				double z = body.pz[i] - p[2];
				out[i * 3] = quantize(x * p[3] + y * p[4] + z * p[5]);
				out[i * 3 + 1] = quantize(x * p[6] + y * p[7] + z * p[8]);
				out[i * 3 + 2] = quantize(x * p[9] + y * p[10] + z * p[11]);
			}
			float[] w = wheels[frames];
			for (int i = 0; i < body.wheels.length; i++) {
				Wheel q = body.wheels[i];
				int o = i * WHEEL_FLOATS;
				w[o] = (float) (q.ax * p[3] + q.ay * p[4] + q.az * p[5]);
				w[o + 1] = (float) (q.ax * p[6] + q.ay * p[7] + q.az * p[8]);
				w[o + 2] = (float) (q.ax * p[9] + q.ay * p[10] + q.az * p[11]);
				w[o + 3] = (float) (q.angle % (Math.PI * 2));
				w[o + 4] = (float) q.spin;
				w[o + 5] = (float) q.squash;
			}
			frames++;
		}

		private static short quantize(double v) {
			return (short) Math.max(-32767, Math.min(32767, Math.round(v * UNIT)));
		}

		/** Latest rigid pose. */
		public double[] last() {
			return pose[Math.max(0, frames - 1)];
		}

		private void writePose(FriendlyByteBuf b, int f) {
			double[] p = pose[f];
			b.writeDouble(p[0]);
			b.writeDouble(p[1]);
			b.writeDouble(p[2]);
			matrix.set((float) p[3], (float) p[4], (float) p[5], (float) p[6], (float) p[7], (float) p[8], (float) p[9], (float) p[10], (float) p[11]);
			matrix.getNormalizedRotation(rotation);
			b.writeShort(Math.round(rotation.x * 32767));
			b.writeShort(Math.round(rotation.y * 32767));
			b.writeShort(Math.round(rotation.z * 32767));
			b.writeShort(Math.round(rotation.w * 32767));
			float[] w = wheels[f];
			for (int i = 0; i < w.length; i += WHEEL_FLOATS) {
				b.writeShort(Math.round(w[i] * 32767));
				b.writeShort(Math.round(w[i + 1] * 32767));
				b.writeShort(Math.round(w[i + 2] * 32767));
				b.writeShort(Math.round(w[i + 3] * 5000));
				b.writeShort(Math.round(Math.max(-650, Math.min(650, w[i + 4])) * 50));
				b.writeByte(Math.round(Math.min(0.25f, w[i + 5]) * 1000));
			}
		}

		private void writeNodes(FriendlyByteBuf b, int f, int tolerance) {
			short[] now = taken[f];
			int count = 0;
			for (int i : body.active) {
				if (moved(now, i * 3, tolerance)) {
					count++;
				}
			}
			b.writeVarInt(count);
			int last = -1;
			for (int i : body.active) {
				int o = i * 3;
				if (!moved(now, o, tolerance)) {
					continue;
				}
				int dx = now[o] - sent[o];
				int dy = now[o + 1] - sent[o + 1];
				int dz = now[o + 2] - sent[o + 2];
				boolean wide = big(dx) || big(dy) || big(dz);
				b.writeVarInt((i - last) << 1 | (wide ? 1 : 0));
				last = i;
				if (wide) {
					b.writeShort(now[o]);
					b.writeShort(now[o + 1]);
					b.writeShort(now[o + 2]);
				} else {
					b.writeByte(dx);
					b.writeByte(dy);
					b.writeByte(dz);
				}
				sent[o] = now[o];
				sent[o + 1] = now[o + 1];
				sent[o + 2] = now[o + 2];
			}
		}

		private static boolean big(int d) {
			return d < -127 || d > 127;
		}

		private boolean moved(short[] now, int o, int tolerance) {
			return Math.abs(now[o] - sent[o]) > tolerance || Math.abs(now[o + 1] - sent[o + 1]) > tolerance || Math.abs(now[o + 2] - sent[o + 2]) > tolerance;
		}

		/** Everything recorded since {@link #begin()}. */
		public byte[] tick(CarStatus status, List<CarEvent> events, int[] brokenBeams, int brokenCount, boolean nodesChanged) {
			FriendlyByteBuf b = new FriendlyByteBuf(Unpooled.buffer(512));
			status.write(b);
			b.writeByte(frames);
			for (int f = 0; f < frames; f++) {
				writePose(b, f);
				writeNodes(b, f, f == frames - 1 ? 1 : 5);
			}
			b.writeVarInt(brokenCount);
			for (int i = 0; i < brokenCount; i++) {
				b.writeVarInt(brokenBeams[i]);
			}
			b.writeBoolean(nodesChanged);
			if (nodesChanged) {
				bits(b, body.nodeOn);
			}
			double[] p = last();
			b.writeVarInt(events.size());
			for (CarEvent e : events) {
				e.write(b, p[0], p[1], p[2]);
			}
			return take(b);
		}

		public byte[] full(String model, int color, CarStatus status) {
			FriendlyByteBuf b = new FriendlyByteBuf(Unpooled.buffer(4096));
			b.writeUtf(model);
			b.writeInt(color);
			status.write(b);
			bits(b, body.nodeOn);
			bits(b, body.broken);
			for (short s : sent) {
				b.writeShort(s);
			}
			writePose(b, Math.max(0, frames - 1));
			return take(b);
		}

		private static byte[] take(FriendlyByteBuf b) {
			byte[] out = new byte[b.readableBytes()];
			b.readBytes(out);
			b.release();
			return out;
		}
	}

	private static void bits(FriendlyByteBuf b, boolean[] a) {
		int v = 0;
		for (int i = 0; i < a.length; i++) {
			v |= a[i] ? 1 << (i & 7) : 0;
			if ((i & 7) == 7 || i == a.length - 1) {
				b.writeByte(v);
				v = 0;
			}
		}
	}

	private static void readBits(FriendlyByteBuf b, boolean[] a) {
		int v = 0;
		for (int i = 0; i < a.length; i++) {
			if ((i & 7) == 0) {
				v = b.readByte();
			}
			a[i] = (v >> (i & 7) & 1) != 0;
		}
	}

	/** Client side: the state of one vehicle as told by the server. */
	public static final class Decoder {
		public final VehicleCatalog.Model model;
		public int color;
		public final CarStatus status = new CarStatus();
		/** As of the full packet; later changes arrive in steps. */
		public final boolean[] nodeOn;
		public final boolean[] broken;
		private short[] nodes;
		public final Frame first;

		public Decoder(int tick, byte[] data) {
			FriendlyByteBuf b = new FriendlyByteBuf(Unpooled.wrappedBuffer(data));
			model = VehicleCatalog.get(b.readUtf());
			color = b.readInt();
			status.read(b);
			Lattice l = model.lattice();
			nodeOn = new boolean[l.nodes];
			broken = new boolean[l.beams];
			readBits(b, nodeOn);
			readBits(b, broken);
			nodes = new short[l.nodes * 3];
			for (int i = 0; i < nodes.length; i++) {
				nodes[i] = b.readShort();
			}
			first = readPose(b);
			first.nodes = nodes;
			first.time = tick + 1;
		}

		private Frame readPose(FriendlyByteBuf b) {
			Frame f = new Frame();
			f.x = b.readDouble();
			f.y = b.readDouble();
			f.z = b.readDouble();
			f.rotation.set(b.readShort(), b.readShort(), b.readShort(), b.readShort()).normalize();
			f.wheels = new float[model.lattice().wheels.length * WHEEL_FLOATS];
			for (int i = 0; i < f.wheels.length; i += WHEEL_FLOATS) {
				f.wheels[i] = b.readShort() / 32767f;
				f.wheels[i + 1] = b.readShort() / 32767f;
				f.wheels[i + 2] = b.readShort() / 32767f;
				f.wheels[i + 3] = b.readShort() / 5000f;
				f.wheels[i + 4] = b.readShort() / 50f;
				f.wheels[i + 5] = b.readUnsignedByte() / 1000f;
			}
			return f;
		}

		private void readNodes(FriendlyByteBuf b) {
			int count = b.readVarInt();
			if (count == 0) {
				return;
			}
			nodes = Arrays.copyOf(nodes, nodes.length);
			int i = -1;
			for (int c = 0; c < count; c++) {
				int h = b.readVarInt();
				i += h >> 1;
				int o = i * 3;
				if ((h & 1) != 0) {
					nodes[o] = b.readShort();
					nodes[o + 1] = b.readShort();
					nodes[o + 2] = b.readShort();
				} else {
					nodes[o] += b.readByte();
					nodes[o + 1] += b.readByte();
					nodes[o + 2] += b.readByte();
				}
			}
		}

		/** Reads one tick of motion. */
		public Step tick(int tick, byte[] data) {
			FriendlyByteBuf b = new FriendlyByteBuf(Unpooled.wrappedBuffer(data));
			Step s = new Step();
			s.time = tick;
			s.status.read(b);
			int n = b.readUnsignedByte();
			Frame last = first;
			for (int i = 0; i < n; i++) {
				Frame f = readPose(b);
				readNodes(b);
				f.nodes = nodes;
				f.time = tick + (i + 1.0) / n;
				s.frames.add(f);
				last = f;
			}
			s.snapped = new int[b.readVarInt()];
			for (int i = 0; i < s.snapped.length; i++) {
				s.snapped[i] = b.readVarInt();
			}
			if (b.readBoolean()) {
				s.nodeOn = new boolean[nodeOn.length];
				readBits(b, s.nodeOn);
			}
			int e = b.readVarInt();
			for (int i = 0; i < e; i++) {
				s.events.add(CarEvent.read(b, last.x, last.y, last.z));
			}
			return s;
		}
	}

	/** One decoded server tick. */
	public static final class Step {
		public double time;
		public final CarStatus status = new CarStatus();
		public final List<Frame> frames = new ArrayList<>(FRAMES);
		public final List<CarEvent> events = new ArrayList<>();
		public int[] snapped;
		/** Which nodes still belong to the vehicle, or null when that did not change. */
		public boolean[] nodeOn;
	}
}
