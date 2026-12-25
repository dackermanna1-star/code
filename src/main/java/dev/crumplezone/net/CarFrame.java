package dev.crumplezone.net;

import java.util.Arrays;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.physics.CarSim;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Structure;
import net.minecraft.network.FriendlyByteBuf;

/**
 * Shape of a car at one instant: its cabin frame and every node. On the wire each node is stored as its deviation from
 * the factory shape, which is a millimetre or two for most of them and so fits in a few bytes.
 */
public final class CarFrame {
	private static final float FINE = 4000;
	private static final float COARSE = 250;

	public double x, y, z;
	/** Unit axes: left, up, forward. */
	public final float[] axes = new float[9];
	/** Node positions relative to the frame's origin, in world directions. Lost pieces are NaN. */
	public final float[] px, py, pz;

	private CarFrame(int nodes) {
		this.px = new float[nodes];
		this.py = new float[nodes];
		this.pz = new float[nodes];
	}

	public static CarFrame of(CarSim sim) {
		SoftBody b = sim.body;
		CarFrame f = new CarFrame(b.n);
		sim.updateFrame();
		f.x = sim.x;
		f.y = sim.y;
		f.z = sim.z;
		float[] a = f.axes;
		a[0] = (float) sim.leftX;
		a[1] = (float) sim.leftY;
		a[2] = (float) sim.leftZ;
		a[3] = (float) sim.upX;
		a[4] = (float) sim.upY;
		a[5] = (float) sim.upZ;
		a[6] = (float) sim.fwdX;
		a[7] = (float) sim.fwdY;
		a[8] = (float) sim.fwdZ;

		for (int i = 0; i < b.n; i++) {
			f.px[i] = (float) (b.px[i] - sim.x);
			f.py[i] = (float) (b.py[i] - sim.y);
			f.pz[i] = (float) (b.pz[i] - sim.z);
		}

		return f;
	}

	/** A shape part of the way between two others. Writes into {@code out} if given, else makes a new frame. */
	public static CarFrame lerp(CarFrame p, CarFrame q, double t, CarFrame out) {
		int n = p.px.length;
		CarFrame f = out == null || out.px.length != n ? new CarFrame(n) : out;
		float u = (float) t;
		f.x = p.x + (q.x - p.x) * t;
		f.y = p.y + (q.y - p.y) * t;
		f.z = p.z + (q.z - p.z) * t;

		for (int i = 0; i < 9; i++) {
			f.axes[i] = p.axes[i] + (q.axes[i] - p.axes[i]) * u;
		}

		for (int i = 0; i < 9; i += 3) {
			float l = (float) Math.sqrt(f.axes[i] * f.axes[i] + f.axes[i + 1] * f.axes[i + 1] + f.axes[i + 2] * f.axes[i + 2]) + 1e-9f;
			f.axes[i] /= l;
			f.axes[i + 1] /= l;
			f.axes[i + 2] /= l;
		}

		for (int i = 0; i < n; i++) {
			f.px[i] = p.px[i] + (q.px[i] - p.px[i]) * u;
			f.py[i] = p.py[i] + (q.py[i] - p.py[i]) * u;
			f.pz[i] = p.pz[i] + (q.pz[i] - p.pz[i]) * u;
		}

		return f;
	}

	public void write(FriendlyByteBuf buf, CarModel model) {
		buf.writeDouble(this.x);
		buf.writeDouble(this.y);
		buf.writeDouble(this.z);
		float[] a = this.axes;

		for (int i = 0; i < 9; i++) {
			if (i < 3 || i >= 6) {
				buf.writeFloat(a[i]);
			}
		}

		Structure s = model.structure;
		int n = this.px.length;
		byte[] kinds = new byte[(n + 3) / 4];
		float[] d = new float[n * 3];

		for (int i = 0; i < n; i++) {
			float x = this.px[i];
			float y = this.py[i];
			float z = this.pz[i];
			float dx = x * a[0] + y * a[1] + z * a[2] - (float) (s.x[i] - model.frameX);
			float dy = x * a[3] + y * a[4] + z * a[5] - (float) (s.y[i] - model.frameY);
			float dz = x * a[6] + y * a[7] + z * a[8] - (float) (s.z[i] - model.frameZ);
			d[i * 3] = dx;
			d[i * 3 + 1] = dy;
			d[i * 3 + 2] = dz;
			float m = Math.max(Math.abs(dx), Math.max(Math.abs(dy), Math.abs(dz)));
			int kind = m < 126 / FINE ? 0 : m < 32000 / FINE ? 1 : m < 32000 / COARSE ? 2 : 3;
			kinds[i / 4] |= (byte) (kind << i % 4 * 2);
		}

		buf.writeBytes(kinds);

		for (int i = 0; i < n * 3; i++) {
			switch (kinds[i / 3 / 4] >> i / 3 % 4 * 2 & 3) {
				case 0 -> buf.writeByte(Math.round(d[i] * FINE));
				case 1 -> buf.writeShort(Math.round(d[i] * FINE));
				case 2 -> buf.writeShort(Math.round(d[i] * COARSE));
				default -> {
				}
			}
		}
	}

	public static CarFrame read(FriendlyByteBuf buf, CarModel model) {
		Structure s = model.structure;
		int n = s.nodeCount;
		CarFrame f = new CarFrame(n);
		f.x = buf.readDouble();
		f.y = buf.readDouble();
		f.z = buf.readDouble();
		float[] a = f.axes;

		for (int i = 0; i < 9; i++) {
			if (i < 3 || i >= 6) {
				a[i] = buf.readFloat();
			}
		}

		// Up is forward crossed with left.
		a[3] = a[7] * a[2] - a[8] * a[1];
		a[4] = a[8] * a[0] - a[6] * a[2];
		a[5] = a[6] * a[1] - a[7] * a[0];
		byte[] kinds = new byte[(n + 3) / 4];
		buf.readBytes(kinds);
		float[] d = new float[3];

		for (int i = 0; i < n; i++) {
			int kind = kinds[i / 4] >> i % 4 * 2 & 3;

			if (kind == 3) {
				f.px[i] = f.py[i] = f.pz[i] = Float.NaN;
				continue;
			}

			for (int k = 0; k < 3; k++) {
				d[k] = kind == 0 ? buf.readByte() / FINE : buf.readShort() / (kind == 1 ? FINE : COARSE);
			}

			float lx = d[0] + (float) (s.x[i] - model.frameX);
			float ly = d[1] + (float) (s.y[i] - model.frameY);
			float lz = d[2] + (float) (s.z[i] - model.frameZ);
			f.px[i] = lx * a[0] + ly * a[3] + lz * a[6];
			f.py[i] = lx * a[1] + ly * a[4] + lz * a[7];
			f.pz[i] = lx * a[2] + ly * a[5] + lz * a[8];
		}

		return f;
	}

	/** Largest difference between two frames, for tests. */
	public float difference(CarFrame o) {
		float worst = (float) (Math.abs(this.x - o.x) + Math.abs(this.y - o.y) + Math.abs(this.z - o.z));

		for (int i = 0; i < this.px.length; i++) {
			worst = Math.max(worst, Math.max(Math.abs(this.px[i] - o.px[i]), Math.max(Math.abs(this.py[i] - o.py[i]), Math.abs(this.pz[i] - o.pz[i]))));
		}

		return Math.max(worst, Arrays.equals(this.axes, o.axes) ? 0 : 1e-7f);
	}
}
