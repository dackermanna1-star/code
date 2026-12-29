package dev.stratus.client.detail;

import dev.stratus.client.audio.SoundscapeDirector;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.sim.WindSimulator;
import dev.stratus.client.surface.SurfaceKind;
import dev.stratus.client.surface.SurfaceMap;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.data.AtlasIds;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ParticleStatus;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Spawns the small number of real particles the mod uses: leaves in the wind, dust and drips.
 *
 * <p>Candidate positions come from the {@link SurfaceMap}, so an attempt costs an array lookup and at most a handful of
 * block reads. All spawn rates have fixed upper bounds.
 */
public final class DetailParticles {
	private static final int LEAF_RADIUS = 26;
	private static final int DUST_RADIUS = 22;
	private static final int DRIP_RADIUS = 13;

	private final RandomSource random = RandomSource.create();
	private final BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();

	public void tick(ClientLevel level, Vec3 camera, WeatherSnapshot weather, WindSimulator wind, SurfaceMap map, SoundscapeDirector audio, float density) {
		Minecraft minecraft = Minecraft.getInstance();
		ParticleStatus status = minecraft.options.particles().get();
		float amount = density * switch (status) {
			case ALL -> 1.0F;
			case DECREASED -> 0.5F;
			case MINIMAL -> 0.0F;
		};
		if (amount <= 0.0F) {
			return;
		}

		StratusConfig config = StratusConfig.get();
		if (config.windParticles) {
			for (int i = this.count(5.0F * amount); i > 0; i--) {
				this.tryLeaf(minecraft, level, camera, weather, wind, map);
			}

			if (weather.get(Signal.WETNESS) < 0.15F) {
				float dust = Math.max(weather.get(Signal.DUST), 0.12F);
				for (int i = this.count(6.0F * amount * dust); i > 0; i--) {
					this.tryDust(minecraft, level, camera, wind, map, dust);
				}
			}
		}

		float water = weather.get(Signal.WETNESS);
		if (config.drips && water > 0.2F && weather.get(Signal.RAIN_SHARE) > 0.5F) {
			float flow = Math.max(weather.get(Signal.PRECIPITATION), water * water * 0.4F);
			for (int i = this.count(26.0F * amount * flow); i > 0; i--) {
				this.tryDrip(minecraft, level, camera, map, audio);
			}
		}
	}

	/** Turns a fractional rate into a whole number that is right on average. */
	private int count(float rate) {
		int whole = (int) rate;
		return whole + (this.random.nextFloat() < rate - whole ? 1 : 0);
	}

	private int randomOffset(int radius) {
		return this.random.nextInt(radius * 2 + 1) - radius;
	}

	private void tryLeaf(Minecraft minecraft, ClientLevel level, Vec3 camera, WeatherSnapshot weather, WindSimulator wind, SurfaceMap map) {
		// Look upwind, so that the leaves blow past the player instead of away.
		int x = Mth.floor(camera.x - wind.dirX() * 9.0F) + this.randomOffset(LEAF_RADIUS);
		int z = Mth.floor(camera.z - wind.dirZ() * 9.0F) + this.randomOffset(LEAF_RADIUS);
		float speed = wind.speedAt(x, z);
		float chance = Mth.clamp((speed - 3.0F) / 11.0F, 0.0F, 1.0F);
		if (this.random.nextFloat() > chance * chance + 0.004F || map.surfaceKind(x, z) != SurfaceKind.FOLIAGE) {
			return;
		}

		float top = map.topHeight(x, z);
		int depth = this.random.nextInt(4);
		this.cursor.set(x, Mth.floor(top - 0.01F) - depth, z);
		BlockState state = level.getBlockState(this.cursor);
		if (!(state.getBlock() instanceof LeavesBlock) || Math.abs(this.cursor.getY() - camera.y) > 28.0) {
			return;
		}

		String sprite;
		int color = 0xFFFFFF;
		if (state.is(Blocks.CHERRY_LEAVES)) {
			sprite = "cherry_" + this.random.nextInt(12);
		} else if (state.is(Blocks.PALE_OAK_LEAVES)) {
			sprite = "pale_oak_" + this.random.nextInt(12);
		} else {
			sprite = "leaf_" + this.random.nextInt(12);
			color = minecraft.getBlockColors().getColor(state, level, this.cursor, 0);
			if (color == -1) {
				color = state.getMapColor(level, this.cursor).col;
			}
		}

		// Leave through the downwind side of the block.
		double px = x + 0.5 + wind.dirX() * 0.62 + (this.random.nextDouble() - 0.5) * 0.5;
		double pz = z + 0.5 + wind.dirZ() * 0.62 + (this.random.nextDouble() - 0.5) * 0.5;
		double py = this.cursor.getY() + this.random.nextDouble();
		if (!level.getBlockState(BlockPos.containing(px, py, pz)).isAir()) {
			return;
		}

		minecraft.particleEngine.add(new WindblownLeafParticle(level, px, py, pz, sprite(minecraft, sprite), wind, color, weather.get(Signal.WETNESS)));
	}

	private void tryDust(Minecraft minecraft, ClientLevel level, Vec3 camera, WindSimulator wind, SurfaceMap map, float strength) {
		int x = Mth.floor(camera.x - wind.dirX() * 6.0F) + this.randomOffset(DUST_RADIUS);
		int z = Mth.floor(camera.z - wind.dirZ() * 6.0F) + this.randomOffset(DUST_RADIUS);
		SurfaceKind kind = map.surfaceKind(x, z);
		float speed = wind.speedAt(x, z);
		if (kind != SurfaceKind.SAND && kind != SurfaceKind.SOIL || this.random.nextFloat() > Mth.clamp((speed - 2.5F) / 7.0F, 0.0F, 1.0F)) {
			return;
		}

		float top = map.topHeight(x, z);
		if (Math.abs(top - camera.y) > 16.0) {
			return;
		}

		BlockState state = level.getBlockState(this.cursor.set(x, Mth.floor(top - 0.01F), z));
		if (state.is(Blocks.GRASS_BLOCK) || state.is(BlockTags.SNOW)) {
			// Turf holds its soil.
			return;
		}

		int color = state.getMapColor(level, this.cursor).col;
		double px = x + this.random.nextDouble();
		double pz = z + this.random.nextDouble();
		minecraft.particleEngine.add(new DustParticle(level, px, top + 0.08, pz, sprite(minecraft, "generic_" + (3 + this.random.nextInt(5))), wind, color,
				0.5F + 0.5F * strength));
	}

	private void tryDrip(Minecraft minecraft, ClientLevel level, Vec3 camera, SurfaceMap map, SoundscapeDirector audio) {
		int x = Mth.floor(camera.x) + this.randomOffset(DRIP_RADIUS);
		int z = Mth.floor(camera.z) + this.randomOffset(DRIP_RADIUS);
		if (map.precipitationType(x, z) != SurfaceMap.PRECIPITATION_RAIN) {
			return;
		}

		float top = map.topHeight(x, z);
		if (Math.abs(top - camera.y) > 20.0) {
			return;
		}

		double px;
		double pz;
		int y = Mth.floor(top - 0.01F);
		if (map.surfaceKind(x, z) == SurfaceKind.FOLIAGE && top - map.groundHeight(x, z) > 1.5F) {
			// Water works its way down through the crown and leaves from its underside.
			int limit = y - 6;
			while (y > limit && level.getBlockState(this.cursor.set(x, y - 1, z)).is(BlockTags.LEAVES)) {
				y--;
			}

			px = x + this.random.nextDouble();
			pz = z + this.random.nextDouble();
		} else {
			int side = this.random.nextInt(4);
			int dx = side == 0 ? 1 : side == 1 ? -1 : 0;
			int dz = side == 2 ? 1 : side == 3 ? -1 : 0;
			if (top - map.groundHeight(x + dx, z + dz) < 1.4F) {
				return;
			}

			double along = this.random.nextDouble();
			px = dx == 0 ? x + along : x + 0.5 + dx * 0.53;
			pz = dz == 0 ? z + along : z + 0.5 + dz * 0.53;
			if (!level.getBlockState(this.cursor.set(x + dx, y, z + dz)).isAir()) {
				return;
			}
		}

		if (!level.getBlockState(this.cursor.set(x, y - 1, z)).isAir() || level.getFluidState(this.cursor.set(x, y, z)).isSource()) {
			return;
		}

		minecraft.particleEngine.add(new DripParticle(level, px, y - 0.04, pz, sprite(minecraft, "drip_hang"), sprite(minecraft, "drip_fall"),
				sprite(minecraft, "splash_" + this.random.nextInt(4)), audio::drip));
	}

	private static TextureAtlasSprite sprite(Minecraft minecraft, String name) {
		return minecraft.getAtlasManager().getAtlasOrThrow(AtlasIds.PARTICLES).getSprite(Identifier.withDefaultNamespace(name));
	}
}
