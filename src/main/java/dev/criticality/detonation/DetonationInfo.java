package dev.criticality.detonation;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModRegistries;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.phys.Vec3;

/**
 * Immutable facts about one detonation. The server decides them once; client and server derive everything else, so a
 * detonation costs one small packet per player no matter how long the cloud lives.
 *
 * @param groundZero point on the ground below the burst
 * @param startTick  game time of the detonation
 * @param seed       0..1, decorrelates turbulence between detonations
 * @param windX      wind drift in blocks per second
 * @param site       what the burst happened over
 */
public record DetonationInfo(
		int id,
		ResourceKey<DetonationProfile> profile,
		float scale,
		Vec3 groundZero,
		float burstHeight,
		long startTick,
		float seed,
		float windX,
		float windZ,
		float soundSpeed,
		BurstSite site) {
	public static final Codec<DetonationInfo> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codec.INT.fieldOf("id").forGetter(DetonationInfo::id),
			ResourceKey.codec(ModRegistries.DEVICE).fieldOf("profile").forGetter(DetonationInfo::profile),
			Codec.FLOAT.fieldOf("scale").forGetter(DetonationInfo::scale),
			Vec3.CODEC.fieldOf("ground_zero").forGetter(DetonationInfo::groundZero),
			Codec.FLOAT.fieldOf("burst_height").forGetter(DetonationInfo::burstHeight),
			Codec.LONG.fieldOf("start").forGetter(DetonationInfo::startTick),
			Codec.FLOAT.fieldOf("seed").forGetter(DetonationInfo::seed),
			Codec.FLOAT.fieldOf("wind_x").forGetter(DetonationInfo::windX),
			Codec.FLOAT.fieldOf("wind_z").forGetter(DetonationInfo::windZ),
			Codec.FLOAT.fieldOf("sound_speed").forGetter(DetonationInfo::soundSpeed),
			BurstSite.CODEC.fieldOf("site").forGetter(DetonationInfo::site)
	).apply(i, DetonationInfo::new));

	public static final StreamCodec<RegistryFriendlyByteBuf, DetonationInfo> STREAM_CODEC = StreamCodec.of((buf, v) -> {
		buf.writeVarInt(v.id);
		buf.writeResourceKey(v.profile);
		buf.writeFloat(v.scale);
		buf.writeVec3(v.groundZero);
		buf.writeFloat(v.burstHeight);
		buf.writeVarLong(v.startTick);
		buf.writeFloat(v.seed);
		buf.writeFloat(v.windX);
		buf.writeFloat(v.windZ);
		buf.writeFloat(v.soundSpeed);
		BurstSite.STREAM_CODEC.encode(buf, v.site);
	}, buf -> new DetonationInfo(buf.readVarInt(), buf.readResourceKey(ModRegistries.DEVICE), buf.readFloat(), buf.readVec3(),
			buf.readFloat(), buf.readVarLong(), buf.readFloat(), buf.readFloat(), buf.readFloat(), buf.readFloat(),
			BurstSite.STREAM_CODEC.decode(buf)));

	public Vec3 burstPoint() {
		return groundZero.add(0.0, burstHeight, 0.0);
	}
}
