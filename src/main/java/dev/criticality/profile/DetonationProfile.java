package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.Optional;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.ComponentSerialization;

/**
 * Data-driven description of one nuclear device. Loaded from {@code data/<namespace>/criticality/device/*.json} into a
 * synchronised dynamic registry, so data packs can add devices without touching code.
 *
 * <p>Only {@code name} and {@code yield_kt} are mandatory. Optional dimensions fall back to {@link ScalingLaws}.
 */
public record DetonationProfile(
		Component name,
		Component description,
		float yieldKilotons,
		Dimensions dimensions,
		CloudLook cloud,
		FireLook fire,
		BlastSpec blast,
		SoundSpec sound) {
	public static final Codec<DetonationProfile> CODEC = RecordCodecBuilder.create(i -> i.group(
			ComponentSerialization.CODEC.fieldOf("name").forGetter(DetonationProfile::name),
			ComponentSerialization.CODEC.optionalFieldOf("description", Component.empty()).forGetter(DetonationProfile::description),
			Codec.floatRange(0.001F, 200_000.0F).fieldOf("yield_kt").forGetter(DetonationProfile::yieldKilotons),
			Dimensions.CODEC.optionalFieldOf("dimensions", Dimensions.DERIVED).forGetter(DetonationProfile::dimensions),
			CloudLook.CODEC.optionalFieldOf("cloud", CloudLook.DEFAULT).forGetter(DetonationProfile::cloud),
			FireLook.CODEC.optionalFieldOf("fire", FireLook.DEFAULT).forGetter(DetonationProfile::fire),
			BlastSpec.CODEC.optionalFieldOf("blast", BlastSpec.DEFAULT).forGetter(DetonationProfile::blast),
			SoundSpec.CODEC.optionalFieldOf("sound", SoundSpec.DEFAULT).forGetter(DetonationProfile::sound)
	).apply(i, DetonationProfile::new));

	/** Resolves every optional dimension and applies a user supplied size multiplier. */
	public ResolvedScale resolve(float scale) {
		float kt = yieldKilotons;
		Dimensions d = dimensions;
		return new ResolvedScale(
				d.fireballRadius.orElseGet(() -> ScalingLaws.fireballRadius(kt)) * scale,
				d.cloudHeight.orElseGet(() -> ScalingLaws.cloudHeight(kt)) * scale,
				d.capRadius.orElseGet(() -> ScalingLaws.capRadius(kt)) * scale,
				d.blastRadius.orElseGet(() -> ScalingLaws.blastRadius(kt)) * scale,
				d.craterRadius.orElseGet(() -> ScalingLaws.craterRadius(kt)) * scale,
				d.burstHeight.orElseGet(() -> ScalingLaws.optimalBurstHeight(kt)) * scale,
				d.fireballSeconds.orElseGet(() -> ScalingLaws.fireballSeconds(kt)) * (float) Math.sqrt(scale),
				d.riseSeconds.orElseGet(() -> ScalingLaws.riseSeconds(kt)) * (float) Math.sqrt(scale),
				d.lingerSeconds.orElseGet(() -> ScalingLaws.lingerSeconds(kt)) * (float) Math.sqrt(scale));
	}

	/** Sizes in blocks and times in seconds. Everything is optional and derived from the yield when missing. */
	public record Dimensions(
			Optional<Float> fireballRadius,
			Optional<Float> cloudHeight,
			Optional<Float> capRadius,
			Optional<Float> blastRadius,
			Optional<Float> craterRadius,
			Optional<Float> burstHeight,
			Optional<Float> fireballSeconds,
			Optional<Float> riseSeconds,
			Optional<Float> lingerSeconds) {
		public static final Dimensions DERIVED = new Dimensions(Optional.empty(), Optional.empty(), Optional.empty(),
				Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty());
		private static final Codec<Float> LENGTH = Codec.floatRange(0.0F, 4096.0F);
		private static final Codec<Float> SECONDS = Codec.floatRange(0.05F, 3600.0F);
		public static final Codec<Dimensions> CODEC = RecordCodecBuilder.create(i -> i.group(
				LENGTH.optionalFieldOf("fireball_radius").forGetter(Dimensions::fireballRadius),
				LENGTH.optionalFieldOf("cloud_height").forGetter(Dimensions::cloudHeight),
				LENGTH.optionalFieldOf("cap_radius").forGetter(Dimensions::capRadius),
				LENGTH.optionalFieldOf("blast_radius").forGetter(Dimensions::blastRadius),
				LENGTH.optionalFieldOf("crater_radius").forGetter(Dimensions::craterRadius),
				LENGTH.optionalFieldOf("burst_height").forGetter(Dimensions::burstHeight),
				SECONDS.optionalFieldOf("fireball_seconds").forGetter(Dimensions::fireballSeconds),
				SECONDS.optionalFieldOf("rise_seconds").forGetter(Dimensions::riseSeconds),
				SECONDS.optionalFieldOf("linger_seconds").forGetter(Dimensions::lingerSeconds)
		).apply(i, Dimensions::new));
	}

	/** Fully resolved sizes, shared by the server simulation and the client renderer. */
	public record ResolvedScale(
			float fireballRadius,
			float cloudHeight,
			float capRadius,
			float blastRadius,
			float craterRadius,
			float burstHeight,
			float fireballSeconds,
			float riseSeconds,
			float lingerSeconds) {
		/** Seconds the cloud needs to dissolve once it starts to. */
		public float dissolveSeconds() {
			return lingerSeconds * 0.75F;
		}

		public float totalSeconds() {
			return lingerSeconds + dissolveSeconds();
		}
	}
}
