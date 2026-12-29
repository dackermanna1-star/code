package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.AcousticView;
import dev.terraphonic.acoustics.ListenerEnvironment;
import dev.terraphonic.acoustics.PropagationField;
import dev.terraphonic.acoustics.SectionSnapshot;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.openal.AcousticEngine;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.Mth;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/** Everything the ambience systems want to know about here and now, gathered once per tick. */
public final class Surroundings {
	public interface SectionVisitor {
		void visit(SectionSnapshot section, int baseX, int baseY, int baseZ);
	}

	private static final int NEARBY = 28;

	public final WindModel wind = new WindModel();
	public TerraphonicConfig config;
	public ClientLevel level;
	public LocalPlayer player;
	public Vec3 ear = Vec3.ZERO;
	public AcousticView view = AcousticView.NONE;
	public PropagationField field = PropagationField.NONE;
	public ListenerEnvironment room = ListenerEnvironment.OPEN_AIR;
	public long tick;

	/** Habitat of the land above, even while underground. */
	public Habitat habitat = Habitat.PLAINS;
	/** Habitats a short walk away in the four compass directions; within earshot of their animals. */
	public final Habitat[] nearby = {Habitat.PLAINS, Habitat.PLAINS, Habitat.PLAINS, Habitat.PLAINS};
	/** Habitat at the listener's own height; differs from {@link #habitat} in cave biomes. */
	public Habitat localHabitat = Habitat.PLAINS;
	public float temperature = 0.8f;
	/** Clock time, 0..24, sunrise around 6. */
	public float hour = 12;
	/** 1 deep in the night, 0 in full day, smooth in between. */
	public float night;
	public float rain;
	public float thunder;
	public boolean snowing;
	/** Lingering wetness of exposed ground: rises in rain, dries over several minutes. */
	public float wetness;
	/** 1 in the open, falling as roofs, walls and distance from the nearest opening close in. */
	public float outdoors = 1;
	/** High-frequency part of the same: what little gets indoors is mostly low-pitched. */
	public float outdoorsBright = 1;
	/** 0 at the surface or in a building, 1 properly underground. */
	public float underground;
	/** Blocks of ground above the listener; negative in the air. */
	public float depth;
	public boolean submerged;

	private boolean fresh = true;

	void reset() {
		fresh = true;
		wetness = 0;
	}

	void update(Minecraft client, AcousticEngine engine, TerraphonicConfig config, Vec3 ear) {
		this.config = config;
		level = client.level;
		player = client.player;
		this.ear = ear;
		view = engine.view();
		field = engine.field();
		room = engine.environment();
		submerged = engine.submerged();
		tick++;

		BlockPos here = BlockPos.containing(ear);
		int surface = level.getHeight(Heightmap.Types.WORLD_SURFACE, here.getX(), here.getZ());
		if (fresh || tick % 20 == 0) {
			Biome biome = level.getBiome(here).value();
			localHabitat = Habitat.of(level.getBiome(here));
			habitat = localHabitat;
			if (localHabitat.isUnderground()) {
				habitat = Habitat.of(level.getBiome(here.atY(surface)));
				if (habitat.isUnderground()) {
					habitat = Habitat.PLAINS;
				}
			}
			temperature = biome.getBaseTemperature();
			for (int i = 0; i < nearby.length; i++) {
				Habitat there = Habitat.of(level.getBiome(here.relative(Direction.from2DDataValue(i), NEARBY).atY(surface)));
				nearby[i] = there.isUnderground() ? habitat : there;
			}
		}
		long day = Math.floorMod(level.getDayTime(), 24000L);
		hour = (day / 1000f + 6) % 24;
		float sunset = Mth.clamp((hour - 18.2f) / 1.6f, 0, 1);
		float sunrise = Mth.clamp((6.6f - hour) / 1.4f, 0, 1);
		night = hour > 12 ? sunset : sunrise;

		boolean weather = habitat.hasWeather() && level.dimensionType().hasSkyLight();
		rain = weather ? level.getRainLevel(1) : 0;
		thunder = weather ? level.getThunderLevel(1) : 0;
		if (rain > 0 && tick % 10 == 0) {
			Biome.Precipitation precipitation = level.getBiome(here.atY(surface)).value().getPrecipitationAt(here.atY(surface), level.getSeaLevel());
			snowing = precipitation == Biome.Precipitation.SNOW;
			if (precipitation == Biome.Precipitation.NONE) {
				rain = 0;
			}
			dry = precipitation == Biome.Precipitation.NONE;
		}
		if (dry) {
			rain = 0;
			thunder *= 0.5f; // deserts hear the storm next door
		}
		float wet = snowing ? 0 : rain;
		wetness += wet > wetness ? (wet - wetness) * 0.004f : -0.00016f * (0.4f + Math.max(0, temperature));
		wetness = Mth.clamp(wetness, 0, 1);

		depth = surface - (float) ear.y;
		double way = field.outdoorDistance;
		float leak = (float) Math.exp(-way / 9);
		float sky = Mth.clamp(room.skyOpenness() * 1.25f, 0, 1);
		float open = Math.max(sky, leak * 0.85f);
		// Thin roofs pass a dull murmur of the weather; thirty blocks of rock pass nothing.
		float through = 0.16f * Mth.clamp(1 - depth / 14, 0, 1);
		float targetOutdoors = Math.max(open, through);
		float targetBright = Math.max(sky, leak * leak * 0.6f + through * 0.2f);
		float targetUnderground = Mth.clamp((depth - 6) / 14, 0, 1) * (1 - sky) * Mth.clamp((float) (way / 24), 0.35f, 1);
		if (!level.dimensionType().hasSkyLight()) {
			targetOutdoors = 0;
			targetBright = 0;
			targetUnderground = habitat == Habitat.NETHER ? 0.5f : 0;
		}
		float ease = fresh ? 1 : 0.06f;
		outdoors += (targetOutdoors - outdoors) * ease;
		outdoorsBright += (targetBright - outdoorsBright) * ease;
		underground += (targetUnderground - underground) * ease * 0.6f;

		float altitude = Mth.clamp(((float) ear.y - 80) / 140, 0, 1);
		float strength = weather ? (0.2f + 0.28f * rain + 0.4f * thunder + 0.3f * altitude) * habitat.windExposure : habitat == Habitat.END ? 0.25f : 0;
		wind.tick(Math.min(strength, 1), ear.x, ear.z);
		fresh = false;
	}

	private boolean dry;

	/** Visits known sections around the listener, nearest shell last; radius in sections. */
	public void sections(int radiusXZ, int radiusY, SectionVisitor visitor) {
		int cx = Mth.floor(ear.x) >> 4;
		int cy = Mth.floor(ear.y) >> 4;
		int cz = Mth.floor(ear.z) >> 4;
		for (int y = cy - radiusY; y <= cy + radiusY; y++) {
			for (int z = cz - radiusXZ; z <= cz + radiusXZ; z++) {
				for (int x = cx - radiusXZ; x <= cx + radiusXZ; x++) {
					SectionSnapshot section = view.section(x, y, z);
					if (section != null && !section.isEmpty()) {
						visitor.visit(section, x << 4, y << 4, z << 4);
					}
				}
			}
		}
	}

	public int surface(int x, int z) {
		return level.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z);
	}

	public double distanceTo(double x, double y, double z) {
		return Math.sqrt(ear.distanceToSqr(x, y, z));
	}

	/** Linear interpolation through (hour, value) pairs, wrapping at midnight. */
	public static float curve(float hour, float[] points) {
		int n = points.length / 2;
		if (n == 0) {
			return 1;
		}
		for (int i = 0; i < n; i++) {
			float h0 = points[i * 2];
			float h1 = points[(i + 1) % n * 2];
			float span = h1 - h0;
			if (span <= 0) {
				span += 24;
			}
			float into = hour - h0;
			if (into < 0) {
				into += 24;
			}
			if (into <= span) {
				return Mth.lerp(into / span, points[i * 2 + 1], points[(i + 1) % n * 2 + 1]);
			}
		}
		return points[1];
	}
}
