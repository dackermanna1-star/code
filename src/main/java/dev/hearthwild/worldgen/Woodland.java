package dev.hearthwild.worldgen;

import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.landscape.Tile;
import dev.hearthwild.worldgen.tree.Species;

/** What grows where: stand density and species mix, including clearings, riverside trees and tree lines. */
final class Woodland {
	private static volatile Woodland last;
	private final Landscape land;
	private final Noise stands;
	private final Noise soil;

	private Woodland(Landscape land) {
		this.land = land;
		this.stands = new Noise(Hash.mix(land.seed + 801));
		// Same noise as SurfacePainter.grove, so trees and forest floor agree.
		this.soil = new Noise(Hash.mix(land.seed + 701));
	}

	static Woodland of(Landscape land) {
		Woodland w = last;
		if (w == null || w.land != land) {
			w = new Woodland(land);
			last = w;
		}
		return w;
	}

	double grove(double x, double z) {
		return soil.at(x / 46, z / 46) * 0.7 + soil.at(x / 17, z / 17) * 0.3;
	}

	double stand(double x, double z) {
		return stands.at(x / 95, z / 95) * 0.75 + stands.at(x / 31, z / 31) * 0.25;
	}

	double density(Region r, Tile t, int x, int z, int wx, int wz) {
		double base = switch (r) {
			case BROADWOOD -> 0.5;
			case AMBERWOOD -> 0.48;
			case ASPEN_GROVE -> 0.62;
			case ROLLING_MEADOWS -> 0.035;
			case HEATHER_MOOR -> 0.025;
			case PINEWOOD -> 0.46;
			case CONIFER_FOREST -> 0.56;
			case FROSTPINE -> 0.5;
			case FROZEN_BARRENS -> 0.012;
			case REED_MARSH -> 0.06;
			case CYPRESS_SWAMP -> 0.5;
			case OLIVE_COAST -> 0.2;
			case BLOSSOM_VALE -> 0.36;
			case GOLDEN_STEPPE -> 0.04;
			case DUNE_SEA -> 0.004;
			case PAINTED_CANYON -> 0.02;
			case RAINFOREST -> 0.6;
			case ALPINE_MEADOW -> 0.05;
			case CRAGS -> 0.008;
			case BEACH -> t.temperature(x, z) > 0.4 ? 0.12 : 0;
			case RIVER, FROZEN_RIVER, GLACIAL_PEAKS, SHINGLE_SHORE -> 0;
			default -> 0;
		};
		if (base == 0) {
			return 0;
		}
		double slope = t.slope(x, z);
		if (slope > 1.05 || t.site(x, z) > 0.25 || t.roadEdge(x, z) < 1.8) {
			return 0;
		}
		double s = stand(wx, wz);
		// Forests open into glades; open country gathers its few trees into copses.
		double k = r.isForest() ? smooth(-0.62, -0.12, s) * (0.8 + 0.35 * s) : smooth(0.15, 0.6, s) * 5 + 0.35;
		double shore = t.shore(x, z);
		if (shore < 14 && shore > 0 && !r.isForest() && r != Region.DUNE_SEA && r != Region.CRAGS && r != Region.GLACIAL_PEAKS) {
			k += 4.5 * smooth(14, 4, shore) * (stands.at(wx / 40.0, wz / 40.0) > -0.1 ? 1 : 0.2);
		}
		if (r == Region.DUNE_SEA && t.water(x, z) == Column.DRY && shore > 0 && shore < 12) {
			k = 60;
		}
		double steep = 1 - smooth(0.7, 1.05, slope);
		double near = smooth(1.8, 7, t.roadEdge(x, z));
		return Math.min(0.95, base * k * steep * (0.4 + 0.6 * near) * land.settings.vegetationDensity());
	}

	static double smooth(double a, double b, double v) {
		double t = Math.max(0, Math.min(1, (v - a) / (b - a)));
		return t * t * (3 - 2 * t);
	}

	Species pick(Region r, Tile t, int x, int z, int wx, int wz, Rng rng, double size) {
		double u = rng.unit();
		double mix = stands.at(wx / 60.0 + 70, wz / 60.0);
		double shore = t.shore(x, z);
		boolean bank = shore > 0 && shore < 11;
		switch (r) {
			case BROADWOOD -> {
				if (bank && u < 0.4) {
					return Species.WILLOW;
				}
				if (size > 0.93 && u < 0.5) {
					return Species.OLD_OAK;
				}
				return mix > 0.35 ? u < 0.65 ? Species.BIRCH : Species.BEECH : mix < -0.35 ? u < 0.7 ? Species.OAK : Species.BEECH : u < 0.55 ? Species.BEECH : u < 0.85 ? Species.OAK : u < 0.97 ? Species.BIRCH : Species.DEAD;
			}
			case AMBERWOOD -> {
				double k = mix + rng.range(-0.35, 0.35);
				return u < 0.07 ? Species.LARCH : u < 0.12 ? Species.BIRCH : u < 0.18 ? Species.SPRUCE : k > 0.22 ? Species.MAPLE_RED : k > -0.2 ? Species.MAPLE_ORANGE : Species.MAPLE_GOLD;
			}
			case ASPEN_GROVE -> {
				return u < 0.06 ? Species.SPRUCE : mix + rng.range(-0.3, 0.3) > -0.05 ? Species.ASPEN_GOLD : Species.ASPEN;
			}
			case ROLLING_MEADOWS -> {
				return bank ? u < 0.6 ? Species.WILLOW : Species.ASPEN : u < 0.5 ? Species.OAK : u < 0.72 ? Species.BEECH : u < 0.9 ? Species.BIRCH : Species.OLD_OAK;
			}
			case HEATHER_MOOR -> {
				return u < 0.5 ? Species.PINE : u < 0.75 ? Species.BIRCH : Species.DEAD;
			}
			case PINEWOOD -> {
				return u < 0.6 ? Species.PINE : u < 0.85 ? Species.SPRUCE : u < 0.95 ? Species.BIRCH : Species.DEAD;
			}
			case CONIFER_FOREST -> {
				return size > 0.72 ? Species.FIR : u < 0.75 ? Species.SPRUCE : u < 0.9 ? Species.LARCH : Species.DEAD;
			}
			case FROSTPINE -> {
				return u < 0.8 ? Species.SPRUCE : u < 0.92 ? Species.PINE : Species.DEAD;
			}
			case FROZEN_BARRENS, CRAGS -> {
				return u < 0.6 ? Species.SPRUCE : Species.DEAD;
			}
			case ALPINE_MEADOW -> {
				return u < 0.55 ? Species.SPRUCE : u < 0.85 ? Species.LARCH : Species.PINE;
			}
			case REED_MARSH -> {
				return u < 0.55 ? Species.WILLOW : u < 0.8 ? Species.BIRCH : Species.DEAD;
			}
			case CYPRESS_SWAMP -> {
				return u < 0.82 ? Species.BALD_CYPRESS : u < 0.92 ? Species.WILLOW : Species.DEAD;
			}
			case OLIVE_COAST -> {
				return mix > 0.2 ? u < 0.6 ? Species.CYPRESS : Species.PINE : u < 0.72 ? Species.OLIVE : u < 0.88 ? Species.CYPRESS : Species.PINE;
			}
			case BLOSSOM_VALE -> {
				return bank && u < 0.3 ? Species.WILLOW : u < 0.78 ? Species.BLOSSOM : u < 0.9 ? Species.BIRCH : Species.BEECH;
			}
			case GOLDEN_STEPPE -> {
				return bank && u < 0.5 ? Species.PALM : u < 0.9 ? Species.ACACIA : Species.DEAD;
			}
			case DUNE_SEA, BEACH -> {
				return Species.PALM;
			}
			case PAINTED_CANYON -> {
				return u < 0.45 ? Species.DEAD : Species.ACACIA;
			}
			case RAINFOREST -> {
				return size > 0.86 ? Species.KAPOK : bank && u < 0.35 || u > 0.93 ? Species.PALM : Species.JUNGLE;
			}
			default -> {
				return null;
			}
		}
	}
}
