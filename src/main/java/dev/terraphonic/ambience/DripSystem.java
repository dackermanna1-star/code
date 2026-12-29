package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.AcousticView;
import dev.terraphonic.acoustics.Material;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.util.Mth;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Water finding its way down: from cave ceilings at any time, and from eaves and branches during and
 * after rain. Every drip is a fixed spot with its own slow rhythm, which is what makes a cave feel
 * like a place instead of a playlist.
 */
public final class DripSystem implements SoundscapeSystem {
	private static final class Drip {
		double x;
		double y;
		double z;
		SoundFamily onto;
		int period;
		int next;
		int life;
		float gain;
		boolean fromRain;
	}

	private final Mixer mixer;
	private final List<Drip> drips = new ArrayList<>();
	private final AcousticView.Hit hit = new AcousticView.Hit();

	public DripSystem(Mixer mixer) {
		this.mixer = mixer;
	}

	@Override
	public void tick(Surroundings world) {
		if (world.submerged) {
			return;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		float density = world.config.soundDensity * world.config.environmentalDetail.density;
		boolean damp = world.wetness > 0.08f && !world.snowing && world.temperature > 0.15f;
		int wanted = Math.round(density * Math.max(world.underground * (world.localHabitat == Habitat.LUSH_CAVE ? 9 : 6), damp ? 7 * world.wetness * Math.max(world.outdoors, 0.3f) : 0));
		if (world.tick % 7 == 2 && drips.size() < wanted) {
			Drip drip = world.underground > 0.4f ? ceiling(world, random) : damp ? eaves(world, random) : null;
			if (drip != null) {
				drips.add(drip);
			}
		}
		for (int i = drips.size() - 1; i >= 0; i--) {
			Drip d = drips.get(i);
			if (--d.life <= 0 || world.distanceTo(d.x, d.y, d.z) > 30 || d.fromRain && !damp) {
				drips.remove(i);
				continue;
			}
			if (--d.next > 0) {
				continue;
			}
			mixer.shot(d.onto, d.onto.category.source, d.x, d.y, d.z, d.gain * Mixer.spread(0.25f), Mixer.spread(0.09f), 0, Mixer.Priority.TEXTURE);
			d.next = Math.max(6, Math.round(d.period * Mixer.spread(0.14f) / (d.fromRain ? 0.4f + world.wetness : 1)));
		}
	}

	/** Down the real tunnel: pick reachable air, look up for a ceiling and down for what the drop hits. */
	private Drip ceiling(Surroundings world, ThreadLocalRandom random) {
		int cell = world.field.randomCell(random, 3, 22);
		if (cell < 0) {
			return null;
		}
		double x = world.field.cellX(cell) + 0.5;
		double y = world.field.cellY(cell) + 0.5;
		double z = world.field.cellZ(cell) + 0.5;
		world.view.cast(x, y, z, 0, 1, 0, 14, hit);
		if (!hit.hit || hit.material != Material.STONE && hit.material != Material.ICE && hit.material != Material.SOIL) {
			return null;
		}
		Drip drip = land(world, x, y, z, random);
		if (drip != null) {
			drip.period = 30 + random.nextInt(170);
			drip.next = 5 + random.nextInt(drip.period);
			drip.life = 1200 + random.nextInt(4800);
		}
		return drip;
	}

	/** Under the edge of a roof or canopy that has been rained on. */
	private Drip eaves(Surroundings world, ThreadLocalRandom random) {
		double angle = random.nextDouble() * Math.PI * 2;
		double radius = 2 + random.nextDouble() * 12;
		int x = Mth.floor(world.ear.x + Math.cos(angle) * radius);
		int z = Mth.floor(world.ear.z + Math.sin(angle) * radius);
		int top = world.surface(x, z);
		int under = top - 1;
		// Walk down through the roof or crown to the first air below it.
		int limit = 12;
		while (limit-- > 0 && (world.view.cell(x, under, z) & 0x3F) != 0) {
			under--;
		}
		if (limit <= 0 || Math.abs(under - world.ear.y) > 16) {
			return null;
		}
		boolean leaf = world.view.material(x, under + 1, z) == Material.FOLIAGE;
		boolean edge = leaf || top > world.surface(x + 1, z) || top > world.surface(x - 1, z) || top > world.surface(x, z + 1) || top > world.surface(x, z - 1);
		if (!edge || under + 1 >= top && !leaf) {
			return null;
		}
		Drip drip = land(world, x + random.nextDouble(), under + 0.5, z + random.nextDouble(), random);
		if (drip == null || under - drip.y < 0.6) {
			return null;
		}
		drip.fromRain = true;
		drip.period = 14 + random.nextInt(50);
		drip.next = random.nextInt(drip.period) + 1;
		drip.life = 300 + random.nextInt(900);
		return drip;
	}

	private Drip land(Surroundings world, double x, double y, double z, ThreadLocalRandom random) {
		world.view.cast(x, y, z, 0, -1, 0, 18, hit);
		if (!hit.hit) {
			return null;
		}
		Drip drip = new Drip();
		drip.x = x;
		drip.y = y - hit.distance + 0.05;
		drip.z = z;
		drip.onto = switch (hit.material) {
			case WATER -> DRIP_CAVE;
			case SOIL, SAND, FOLIAGE, CLOTH, SNOW -> DRIP_LEAF;
			case LAVA -> null;
			default -> random.nextFloat() < 0.35f ? DRIP_CAVE : DRIP_STONE; // some stone floors hold puddles
		};
		drip.gain = 0.45f + random.nextFloat() * 0.45f;
		return drip.onto == null ? null : drip;
	}

	@Override
	public void reset() {
		drips.clear();
	}
}
