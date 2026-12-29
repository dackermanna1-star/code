package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

/**
 * Flash and fireball.
 *
 * @param temperature peak brightness temperature on the shader's scale: 1 is orange flame, 3 and above reads as white
 * @param cooling     cooling time multiplier; big fireballs stay incandescent far longer
 * @param tint        multiplied onto the incandescence colour
 * @param flash       strength of the thermal flash
 * @param pulseDip    depth of the minimum between the two light pulses, the signature of an atmospheric nuclear burst
 */
public record FireLook(float temperature, float cooling, int tint, float flash, float pulseDip) {
	public static final FireLook DEFAULT = new FireLook(5.5F, 1.0F, 0xFFFFFF, 1.0F, 0.75F);
	public static final Codec<FireLook> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codec.floatRange(0.5F, 12.0F).optionalFieldOf("temperature", DEFAULT.temperature).forGetter(FireLook::temperature),
			Codec.floatRange(0.1F, 10.0F).optionalFieldOf("cooling", DEFAULT.cooling).forGetter(FireLook::cooling),
			Codecs.RGB.optionalFieldOf("tint", DEFAULT.tint).forGetter(FireLook::tint),
			Codecs.GAIN.optionalFieldOf("flash", DEFAULT.flash).forGetter(FireLook::flash),
			Codecs.UNIT.optionalFieldOf("pulse_dip", DEFAULT.pulseDip).forGetter(FireLook::pulseDip)
	).apply(i, FireLook::new));
}
