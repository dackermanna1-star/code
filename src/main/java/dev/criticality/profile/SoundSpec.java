package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import net.minecraft.util.StringRepresentable;

/**
 * Soundscape of a detonation.
 *
 * @param scale     recording set used for the blast itself
 * @param pitch     base pitch, lower is heavier
 * @param rumble    strength of the rolling low frequency tail
 * @param echoes    number of terrain echoes that follow the front
 * @param aftermath strength of the wind and fire bed afterwards
 */
public record SoundSpec(Scale scale, float pitch, float rumble, int echoes, float aftermath) {
	public static final SoundSpec DEFAULT = new SoundSpec(Scale.KILOTON, 1.0F, 1.0F, 2, 1.0F);
	public static final Codec<SoundSpec> CODEC = RecordCodecBuilder.create(i -> i.group(
			Scale.CODEC.optionalFieldOf("scale", DEFAULT.scale).forGetter(SoundSpec::scale),
			Codec.floatRange(0.5F, 2.0F).optionalFieldOf("pitch", DEFAULT.pitch).forGetter(SoundSpec::pitch),
			Codecs.GAIN.optionalFieldOf("rumble", DEFAULT.rumble).forGetter(SoundSpec::rumble),
			Codec.intRange(0, 6).optionalFieldOf("echoes", DEFAULT.echoes).forGetter(SoundSpec::echoes),
			Codecs.GAIN.optionalFieldOf("aftermath", DEFAULT.aftermath).forGetter(SoundSpec::aftermath)
	).apply(i, SoundSpec::new));

	public enum Scale implements StringRepresentable {
		TACTICAL("tactical"),
		KILOTON("kiloton"),
		MEGATON("megaton");

		public static final Codec<Scale> CODEC = StringRepresentable.fromEnum(Scale::values);
		private final String id;

		Scale(String id) {
			this.id = id;
		}

		@Override
		public String getSerializedName() {
			return id;
		}
	}
}
