package dev.umbralight.item;

import java.util.Locale;

import com.mojang.serialization.Codec;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.util.StringRepresentable;

/** Brightness steps of the flashlight. */
public enum BeamMode implements StringRepresentable {
	LOW(1, 0.28F, 26.0F),
	MEDIUM(2, 1.0F, 42.0F),
	HIGH(4, 2.6F, 60.0F);

	public static final Codec<BeamMode> CODEC = StringRepresentable.fromEnum(BeamMode::values);
	public static final StreamCodec<ByteBuf, BeamMode> STREAM_CODEC = ByteBufCodecs.idMapper(index -> values()[Math.floorMod(index, values().length)], BeamMode::ordinal);

	private final int drainPerSecond;
	private final float intensity;
	private final float range;

	BeamMode(int drainPerSecond, float intensity, float range) {
		this.drainPerSecond = drainPerSecond;
		this.intensity = intensity;
		this.range = range;
	}

	/** Charge units used per second. A full battery holds {@link Charge#CAPACITY} units. */
	public int drainPerSecond() {
		return this.drainPerSecond;
	}

	public float intensity() {
		return this.intensity;
	}

	/** Distance in blocks after which the beam has faded out. */
	public float range() {
		return this.range;
	}

	public BeamMode next() {
		return values()[(this.ordinal() + 1) % values().length];
	}

	@Override
	public String getSerializedName() {
		return this.name().toLowerCase(Locale.ROOT);
	}
}
