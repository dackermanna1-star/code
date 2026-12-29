package dev.criticality.block;

import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModRegistries;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.resources.ResourceKey;
import net.minecraft.util.Mth;

/** Player adjustable part of a placed device. */
public record DeviceSettings(ResourceKey<DetonationProfile> profile, float scale, int fuseTicks) {
	public static final float MIN_SCALE = 0.1F;
	public static final float MAX_SCALE = 3.0F;
	public static final int MIN_FUSE = 0;
	public static final int MAX_FUSE = 20 * 600;
	public static final int DEFAULT_FUSE = 20 * 5;

	public static final StreamCodec<ByteBuf, DeviceSettings> STREAM_CODEC = StreamCodec.composite(
			ResourceKey.streamCodec(ModRegistries.DEVICE), DeviceSettings::profile,
			ByteBufCodecs.FLOAT, DeviceSettings::scale,
			ByteBufCodecs.VAR_INT, DeviceSettings::fuseTicks,
			DeviceSettings::new);

	/** Clamps on construction, so neither packets nor edited saves can introduce absurd values. */
	public DeviceSettings {
		scale = Float.isFinite(scale) ? Mth.clamp(scale, MIN_SCALE, MAX_SCALE) : 1.0F;
		fuseTicks = Mth.clamp(fuseTicks, MIN_FUSE, MAX_FUSE);
	}

	public static DeviceSettings of(ResourceKey<DetonationProfile> profile) {
		return new DeviceSettings(profile, 1.0F, DEFAULT_FUSE);
	}
}
