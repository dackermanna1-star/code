package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

/**
 * Effect on the world.
 *
 * @param destruction multiplier on the overpressure applied to blocks
 * @param crater      multiplier on the crater depth
 * @param fires       density of the fires that are lit, 0 to 1 is sensible
 * @param damage      multiplier on entity damage
 * @param shake       camera shake multiplier
 * @param distortion  strength of the visible refraction in the shock front
 */
public record BlastSpec(float destruction, float crater, float fires, float damage, float shake, float distortion) {
	public static final BlastSpec DEFAULT = new BlastSpec(1.0F, 1.0F, 0.5F, 1.0F, 1.0F, 1.0F);
	public static final Codec<BlastSpec> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codecs.GAIN.optionalFieldOf("destruction", DEFAULT.destruction).forGetter(BlastSpec::destruction),
			Codecs.GAIN.optionalFieldOf("crater", DEFAULT.crater).forGetter(BlastSpec::crater),
			Codecs.UNIT.optionalFieldOf("fires", DEFAULT.fires).forGetter(BlastSpec::fires),
			Codecs.GAIN.optionalFieldOf("damage", DEFAULT.damage).forGetter(BlastSpec::damage),
			Codecs.GAIN.optionalFieldOf("shake", DEFAULT.shake).forGetter(BlastSpec::shake),
			Codecs.GAIN.optionalFieldOf("distortion", DEFAULT.distortion).forGetter(BlastSpec::distortion)
	).apply(i, BlastSpec::new));
}
