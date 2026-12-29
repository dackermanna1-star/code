package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Individual animals rather than a wildlife soundtrack. Each caller picks a real perch (a leaf
 * block, a stretch of water, a spot in the sky), sings a bout of phrases with natural pauses, may be
 * answered by a neighbour, flushes when approached and goes quiet after a fright.
 */
public final class WildlifeSystem implements SoundscapeSystem {
	private static final class Caller {
		final Species species;
		double x;
		double y;
		double z;
		/** Flying callers drift. */
		double driftX;
		double driftZ;
		int remaining;
		int wait;
		/** Each individual has its own voice. */
		final float pitch;
		final float gain;

		Caller(Species species, float pitch, float gain) {
			this.species = species;
			this.pitch = pitch;
			this.gain = gain;
		}
	}

	private final Mixer mixer;
	private final EmitterPool chorus;
	private final List<Caller> callers = new ArrayList<>();
	private List<Species> species = List.of();
	private long quietUntil;
	/** False from arriving in a landscape until its usual number of animals has been found. */
	private boolean settled;
	private double lastX;
	private double lastZ;

	public WildlifeSystem(Mixer mixer) {
		this.mixer = mixer;
		chorus = new EmitterPool(mixer, 6);
	}

	public void setSpecies(List<Species> species) {
		this.species = species;
		callers.clear();
	}

	public int population() {
		return callers.size();
	}

	/** A bang: everything in earshot stops and most of it leaves. */
	public void startle(double x, double y, double z, double radius, long until) {
		callers.removeIf(c -> Mth.square(c.x - x) + Mth.square(c.z - z) < radius * radius);
		quietUntil = Math.max(quietUntil, until);
	}

	@Override
	public void tick(Surroundings world) {
		boolean present = !world.submerged && world.habitat.hasWeather() && world.underground < 0.75f && world.config.wildlifeVolume > 0;
		boolean travelled = Mth.square(world.ear.x - lastX) + Mth.square(world.ear.z - lastZ) > 40 * 40;
		lastX = world.ear.x;
		lastZ = world.ear.z;
		if (!present || travelled) {
			settled = false; // the animals were here before the listener was
		}
		if (!present) {
			callers.clear();
			chorus.commit(0);
			return;
		}
		if (world.tick % 20 == 11) {
			distantChorus(world);
			if (world.tick > quietUntil && !world.snowing) {
				recruit(world);
			}
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		List<Caller> answers = null;
		for (Iterator<Caller> it = callers.iterator(); it.hasNext(); ) {
			Caller c = it.next();
			double distance = world.distanceTo(c.x, c.y, c.z);
			if (distance > c.species.maxDistance() * 1.6 + 8) {
				it.remove(); // left behind
				continue;
			}
			if (world.config.wildlifeReacts && c.species.shy() > 0 && distance < c.species.shy()) {
				if (!c.species.silentFlee()) {
					mixer.shot(BIRD_WINGS, c.x, c.y, c.z, 0.7f);
				}
				it.remove();
				continue;
			}
			c.x += c.driftX;
			c.z += c.driftZ;
			if (--c.wait > 0) {
				continue;
			}
			// Gusts carry small voices away; singers wait for the lull.
			float gust = world.wind.at(c.x, c.z);
			if (gust > 0.75f && random.nextFloat() < 0.6f) {
				c.wait = 30;
				continue;
			}
			float pitch = c.pitch * Mixer.spread(0.015f);
			mixer.shot(c.species.sound(), c.species.sound().category.source, c.x, c.y, c.z, c.species.gain() * c.gain * Mixer.spread(0.15f), pitch, 0, Mixer.Priority.NORMAL);
			c.wait = (int) (20 * Mth.lerp(Math.pow(random.nextDouble(), 1.6), c.species.minGap(), c.species.maxGap())) + 24;
			if (--c.remaining <= 0) {
				it.remove();
			} else if (random.nextFloat() < 0.12f && callers.size() < world.config.environmentalDetail.callers) {
				Caller answer = settle(world, c.species, random); // a rival replies from its own territory
				if (answer != null) {
					answer.wait = 15 + random.nextInt(50);
					answers = answers == null ? new ArrayList<>() : answers;
					answers.add(answer);
				}
			}
		}
		if (answers != null) {
			callers.addAll(answers);
		}
	}

	private void recruit(Surroundings world) {
		ThreadLocalRandom random = ThreadLocalRandom.current();
		int capacity = Math.round(world.config.environmentalDetail.callers * Math.min(1, world.config.soundDensity));
		if (callers.size() >= capacity) {
			return;
		}
		float total = 0;
		float potential = 0;
		float[] activity = new float[species.size()];
		for (int i = 0; i < activity.length; i++) {
			Species s = species.get(i);
			int already = 0;
			for (Caller c : callers) {
				already += c.species == s ? 1 : 0;
			}
			float active = s.activity(world.habitat, world.hour, world.rain);
			for (Habitat near : world.nearby) {
				active = Math.max(active, 0.8f * s.activity(near, world.hour, world.rain)); // the edge of a wood has the wood's birds
			}
			activity[i] = already >= s.limit() ? 0 : active / (1 + already);
			total += activity[i];
			potential += active;
		}
		settled |= callers.size() >= Math.min(capacity, Math.round(potential * 1.7f));
		// Expected arrivals: a busy dawn fills up within a minute, a quiet night barely stirs.
		if (random.nextFloat() > (settled ? total * 0.11f : 0.7f) * world.config.soundDensity) {
			return;
		}
		float pick = random.nextFloat() * total;
		for (int i = 0; i < activity.length; i++) {
			pick -= activity[i];
			if (pick <= 0 && activity[i] > 0) {
				Caller caller = settle(world, species.get(i), random);
				if (caller != null) {
					callers.add(caller);
				}
				return;
			}
		}
	}

	/** Finds a believable place for an animal, or null if this landscape has none. */
	private Caller settle(Surroundings world, Species s, ThreadLocalRandom random) {
		Caller caller = new Caller(s, Mixer.spread(0.05f), 0.75f + random.nextFloat() * 0.25f);
		caller.remaining = random.nextInt(s.minBout(), s.maxBout() + 1);
		caller.wait = 10 + random.nextInt(60);
		double angle = random.nextDouble() * Math.PI * 2;
		double distance = Mth.lerp(Math.sqrt(random.nextDouble()), s.minDistance(), s.maxDistance());
		double x = world.ear.x + Math.cos(angle) * distance;
		double z = world.ear.z + Math.sin(angle) * distance;
		switch (s.perch()) {
			case CANOPY, WATER -> {
				Vec3 spot = feature(world, s, random);
				if (spot == null) {
					return null;
				}
				caller.x = spot.x;
				caller.y = spot.y;
				caller.z = spot.z;
			}
			case GROUND -> {
				caller.x = x;
				caller.y = world.surface(Mth.floor(x), Mth.floor(z)) + 0.6;
				caller.z = z;
				if (Math.abs(caller.y - world.ear.y) > 40) {
					return null;
				}
			}
			case SKY -> {
				caller.x = x;
				caller.y = Math.max(world.ear.y, world.surface(Mth.floor(x), Mth.floor(z))) + 10 + random.nextDouble() * 16;
				caller.z = z;
				double heading = random.nextDouble() * Math.PI * 2;
				double speed = 0.12 + random.nextDouble() * 0.2;
				caller.driftX = Math.cos(heading) * speed;
				caller.driftZ = Math.sin(heading) * speed;
			}
			case FAR -> {
				caller.x = x;
				caller.y = Math.max(world.ear.y, world.surface(Mth.floor(x), Mth.floor(z))) + 6;
				caller.z = z;
			}
		}
		return caller;
	}

	private static Vec3 feature(Surroundings world, Species s, ThreadLocalRandom random) {
		boolean water = s.perch() == Species.Perch.WATER;
		Vec3[] found = {null};
		int[] seen = {0};
		world.sections(Math.min(4, 1 + (int) (s.maxDistance() / 16)), 2, (section, x, y, z) -> {
			short[][] kinds = water ? new short[][] {section.samples(BlockTraits.FEATURE_WATER_STILL)}
					: new short[][] {section.samples(BlockTraits.FEATURE_BROADLEAF), section.samples(BlockTraits.FEATURE_CONIFER)};
			for (short[] samples : kinds) {
				if (samples.length == 0) {
					continue;
				}
				short pick = samples[random.nextInt(samples.length)];
				Vec3 at = new Vec3(x + (pick & 15) + 0.5, y + (pick >> 8 & 15) + (water ? 1.1 : 0.5), z + (pick >> 4 & 15) + 0.5);
				double distance = at.distanceTo(world.ear);
				if (distance >= s.minDistance() * 0.8 && distance <= s.maxDistance() && random.nextInt(++seen[0]) == 0) {
					found[0] = at;
				}
			}
		});
		return found[0];
	}

	/** Birds too far away to pick out: the haze of song behind the soloists. */
	private void distantChorus(Surroundings world) {
		float dawn = Surroundings.curve(world.hour, new float[] {4.6f, 0, 5.6f, 1, 7.5f, 0.75f, 11, 0.35f, 16, 0.3f, 18.3f, 0.6f, 19.6f, 0});
		float calm = (1 - 0.8f * world.rain) * (1 - 0.5f * Mth.clamp(world.wind.mean() * 1.3f - 0.3f, 0, 1)) * (world.tick < quietUntil ? 0.1f : 1);
		boolean jungle = world.habitat == Habitat.JUNGLE;
		float rich = richness(world.habitat);
		for (Habitat near : world.nearby) {
			rich = Math.max(rich, 0.85f * richness(near));
		}
		for (int i = 0; i < 3; i++) {
			// Three fixed bearings that move with the listener: a horizon, not a place.
			double angle = i * 2.094 + 0.7;
			double x = world.ear.x + Math.cos(angle) * (jungle ? 24 : 30);
			double z = world.ear.z + Math.sin(angle) * (jungle ? 24 : 30);
			double y = world.ear.y + 6;
			if (jungle) {
				chorus.offer(i, BIRD_JUNGLE_BED, x, y, z, (1 - world.night) * (0.6f + 0.4f * dawn) * calm * world.outdoors);
				chorus.offer(i, BIRD_JUNGLE_NIGHT, x, y, z, world.night * 0.8f * calm * world.outdoors);
			} else {
				chorus.offer(i, BIRD_DISTANT, x, y, z, rich * dawn * calm * world.outdoors);
			}
		}
		chorus.commit(world.config.environmentalDetail.loops >= 22 ? 3 : 2);
	}

	private static float richness(Habitat habitat) {
		return switch (habitat) {
			case FOREST -> 1;
			case RIVER, SWAMP -> 0.7f;
			case TAIGA, PLAINS -> 0.55f;
			case SAVANNA, MOUNTAIN -> 0.3f;
			default -> 0;
		};
	}

	@Override
	public void reset() {
		settled = false;
		callers.clear();
		chorus.releaseAll();
		quietUntil = 0;
	}
}
