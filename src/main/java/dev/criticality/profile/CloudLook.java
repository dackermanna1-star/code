package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

/**
 * Silhouette and material of the mushroom cloud.
 *
 * @param ringRatio   major radius of the vortex ring relative to the cap radius; high values open a visible donut
 * @param flattening  final vertical squash of the cap, small values give the spread anvil of megaton clouds
 * @param domeRise    height of the crown above the vortex ring relative to the tube radius
 * @param billow      size of the cauliflower displacement relative to the tube radius
 * @param billowScale wavelength of the billows, larger is smoother and reads as a bigger cloud
 * @param stemRatio   waist radius of the stem relative to the cap radius
 * @param stemDensity optical density of the stem, 0 removes it (high air bursts)
 * @param skirt       strength of the dust skirt around the foot
 * @param condensation strength of the Wilson dome in the humid air behind the shock
 * @param pileus      strength of the smooth ice cap that forms above fast rising clouds
 * @param rings       strength of the condensation rings around the stem
 * @param roll        vortex rotation speed multiplier
 * @param smoke       smoke albedo
 * @param dust        lofted soil albedo, blended with the actual ground at the burst point
 */
public record CloudLook(
		float ringRatio,
		float flattening,
		float domeRise,
		float billow,
		float billowScale,
		float stemRatio,
		float stemDensity,
		float skirt,
		float condensation,
		float pileus,
		float rings,
		float roll,
		int smoke,
		int dust) {
	public static final CloudLook DEFAULT = new CloudLook(0.58F, 0.78F, 1.15F, 0.34F, 1.0F, 0.17F, 1.0F, 1.0F, 0.4F, 0.0F, 0.0F, 1.0F, 0x8C857E, 0x8A7259);
	public static final Codec<CloudLook> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codec.floatRange(0.2F, 0.8F).optionalFieldOf("ring_ratio", DEFAULT.ringRatio).forGetter(CloudLook::ringRatio),
			Codec.floatRange(0.25F, 1.5F).optionalFieldOf("flattening", DEFAULT.flattening).forGetter(CloudLook::flattening),
			Codec.floatRange(0.3F, 3.0F).optionalFieldOf("dome_rise", DEFAULT.domeRise).forGetter(CloudLook::domeRise),
			Codec.floatRange(0.05F, 0.8F).optionalFieldOf("billow", DEFAULT.billow).forGetter(CloudLook::billow),
			Codec.floatRange(0.25F, 4.0F).optionalFieldOf("billow_scale", DEFAULT.billowScale).forGetter(CloudLook::billowScale),
			Codec.floatRange(0.02F, 0.6F).optionalFieldOf("stem_ratio", DEFAULT.stemRatio).forGetter(CloudLook::stemRatio),
			Codecs.GAIN.optionalFieldOf("stem_density", DEFAULT.stemDensity).forGetter(CloudLook::stemDensity),
			Codecs.GAIN.optionalFieldOf("skirt", DEFAULT.skirt).forGetter(CloudLook::skirt),
			Codecs.GAIN.optionalFieldOf("condensation", DEFAULT.condensation).forGetter(CloudLook::condensation),
			Codecs.GAIN.optionalFieldOf("pileus", DEFAULT.pileus).forGetter(CloudLook::pileus),
			Codecs.GAIN.optionalFieldOf("rings", DEFAULT.rings).forGetter(CloudLook::rings),
			Codecs.GAIN.optionalFieldOf("roll", DEFAULT.roll).forGetter(CloudLook::roll),
			Codecs.RGB.optionalFieldOf("smoke", DEFAULT.smoke).forGetter(CloudLook::smoke),
			Codecs.RGB.optionalFieldOf("dust", DEFAULT.dust).forGetter(CloudLook::dust)
	).apply(i, CloudLook::new));
}
