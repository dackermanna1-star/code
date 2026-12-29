package dev.criticality.detonation;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.criticality.registry.ModTags;
import io.netty.buffer.ByteBuf;
import java.util.Arrays;
import net.minecraft.core.BlockPos;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.phys.Vec3;

/**
 * Ground conditions at the burst point. They tint the dust and decide whether the stem carries soil or sea spray.
 *
 * @param dustiness   0..1 share of loose ground
 * @param groundColor average colour of the solid ground
 * @param water       0..1 share of open water
 * @param humidity    0..1, drives condensation effects
 */
public record BurstSite(float dustiness, int groundColor, float water, float humidity) {
	public static final Codec<BurstSite> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codec.FLOAT.fieldOf("dustiness").forGetter(BurstSite::dustiness),
			Codec.INT.fieldOf("ground_color").forGetter(BurstSite::groundColor),
			Codec.FLOAT.fieldOf("water").forGetter(BurstSite::water),
			Codec.FLOAT.fieldOf("humidity").forGetter(BurstSite::humidity)
	).apply(i, BurstSite::new));
	public static final StreamCodec<ByteBuf, BurstSite> STREAM_CODEC = StreamCodec.composite(
			ByteBufCodecs.FLOAT, BurstSite::dustiness,
			ByteBufCodecs.INT, BurstSite::groundColor,
			ByteBufCodecs.FLOAT, BurstSite::water,
			ByteBufCodecs.FLOAT, BurstSite::humidity,
			BurstSite::new);

	private static final int RINGS = 3;
	private static final int SPOKES = 8;
	private static final int SPRAY = 0xC4CDD2;

	/** Survey result: the site plus the prevailing ground level, which ignores towers and pits right at the centre. */
	public record Survey(BurstSite site, double groundY) {
	}

	public static Survey survey(ServerLevel level, Vec3 burst, float radius) {
		int[] heights = new int[1 + RINGS * SPOKES];
		int count = 0;
		float dust = 0.0F;
		float water = 0.0F;
		int land = 0;
		long r = 0;
		long g = 0;
		long b = 0;
		for (int i = 0; i < heights.length; i++) {
			double distance = i == 0 ? 0.0 : radius * (1 + (i - 1) / SPOKES) / RINGS;
			double angle = (i - 1) % SPOKES * Math.PI * 2.0 / SPOKES;
			int x = (int) Math.floor(burst.x + Math.cos(angle) * distance);
			int z = (int) Math.floor(burst.z + Math.sin(angle) * distance);
			LevelChunk chunk = level.getChunkSource().getChunkNow(x >> 4, z >> 4);
			if (chunk == null) {
				continue;
			}
			int y = chunk.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x & 15, z & 15);
			BlockPos pos = new BlockPos(x, y, z);
			BlockState state = chunk.getBlockState(pos);
			heights[count++] = y + 1;
			if (state.getFluidState().is(FluidTags.WATER)) {
				water++;
				continue;
			}
			dust += state.is(BlockTags.DIRT) || state.is(BlockTags.SAND) || state.is(BlockTags.SNOW) ? 1.0F : 0.55F;
			// The turf burns off in the flash. What rises is the soil below it.
			int color = (state.is(ModTags.SOIL) ? MapColor.DIRT : state.getMapColor(level, pos)).col;
			land++;
			r += color >> 16 & 0xFF;
			g += color >> 8 & 0xFF;
			b += color & 0xFF;
		}
		if (count == 0) {
			return new Survey(new BurstSite(0.7F, 0x8A7259, 0.0F, 0.4F), burst.y);
		}
		Arrays.sort(heights, 0, count);
		int color = land == 0 ? SPRAY : (int) (r / land) << 16 | (int) (g / land) << 8 | (int) (b / land);
		float wet = water / count;
		float downfall = level.isRaining() ? 0.9F : level.getBiome(BlockPos.containing(burst)).value().hasPrecipitation() ? 0.45F : 0.1F;
		return new Survey(new BurstSite(dust / count, color, wet, Math.min(1.0F, Math.max(downfall, wet * 0.9F))), heights[count / 2]);
	}
}
