package dev.crumplezone.net;

import java.util.ArrayList;
import java.util.List;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.CarSpecs;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * One tick in the life of a car, server to client. Frames are evenly spaced over the tick that ends at the given time.
 *
 * @param spec index into {@link CarSpecs#all()}
 * @param tick server time in ticks at the last frame
 * @param timeScale speed of simulated time relative to real time
 * @param jump whether the car was moved rather than having driven there, so that it should not be interpolated
 */
public record CarStatePayload(int entity, int spec, long tick, float timeScale, boolean jump, CarFrame[] frames, CarStatus status, List<CarEvent> events)
		implements CustomPacketPayload {
	public static final Type<CarStatePayload> TYPE = new Type<>(CrumpleZone.id("car_state"));
	public static final StreamCodec<RegistryFriendlyByteBuf, CarStatePayload> CODEC = StreamCodec.of((buf, p) -> p.write(buf), CarStatePayload::read);

	private void write(RegistryFriendlyByteBuf buf) {
		CarModel model = CarModel.of(CarSpecs.all().get(this.spec));
		buf.writeVarInt(this.entity);
		buf.writeByte(this.spec);
		buf.writeVarLong(this.tick);
		buf.writeFloat(this.timeScale);
		buf.writeBoolean(this.jump);
		buf.writeByte(this.frames.length);

		for (CarFrame f : this.frames) {
			f.write(buf, model);
		}

		this.status.write(buf);
		buf.writeByte(this.events.size());

		for (CarEvent e : this.events) {
			e.write(buf);
		}
	}

	private static CarStatePayload read(RegistryFriendlyByteBuf buf) {
		int entity = buf.readVarInt();
		int spec = buf.readUnsignedByte();

		if (spec >= CarSpecs.all().size()) {
			throw new IllegalArgumentException("Unknown car model " + spec);
		}

		CarModel model = CarModel.of(CarSpecs.all().get(spec));
		long tick = buf.readVarLong();
		float scale = buf.readFloat();
		boolean jump = buf.readBoolean();
		CarFrame[] frames = new CarFrame[buf.readUnsignedByte()];

		for (int i = 0; i < frames.length; i++) {
			frames[i] = CarFrame.read(buf, model);
		}

		CarStatus status = CarStatus.read(buf);
		int count = buf.readUnsignedByte();
		List<CarEvent> events = new ArrayList<>(count);

		for (int i = 0; i < count; i++) {
			events.add(CarEvent.read(buf));
		}

		return new CarStatePayload(entity, spec, tick, scale, jump, frames, status, events);
	}

	@Override
	public Type<? extends CustomPacketPayload> type() {
		return TYPE;
	}
}
