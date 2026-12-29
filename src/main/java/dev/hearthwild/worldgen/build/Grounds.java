package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import net.minecraft.core.Direction;

/** The land around large buildings: paving, parking, fences, lamps and the wild growth reclaiming them. */
final class Grounds {
	static final String ASPHALT = "asphalt*3|asphalt_worn*4|asphalt_mossy*2";
	static final String PAVING = "paving_slabs*4|cracked_paving_slabs*3|mossy_ground";

	private final Draft d;
	private final Rng rng;
	private final Region region;

	Grounds(Draft d, Region region) {
		this.d = d;
		this.rng = d.rng;
		this.region = region;
	}

	/** Untouched ground of the lot. */
	boolean bare(int x, int z) {
		return x >= 0 && z >= 0 && x < d.w && z < d.d && d.get(x, -1, z) == null && d.get(x, 0, z) == null;
	}

	void pave(int x0, int z0, int x1, int z1, String m) {
		Mat q = Draft.mat(m);
		for (int x = Math.max(0, Math.min(x0, x1)); x <= Math.min(d.w - 1, Math.max(x0, x1)); x++) {
			for (int z = Math.max(0, Math.min(z0, z1)); z <= Math.min(d.d - 1, Math.max(z0, z1)); z++) {
				if (d.get(x, -1, z) == null && d.get(x, 0, z) == null) {
					d.set(x, -1, z, q);
					d.set(x, 0, z, Draft.AIR);
				}
			}
		}
	}

	/** A car three blocks long whose nose points towards {@code f}. */
	boolean car(int x, int z, Direction f) {
		int dx = f.getStepX(), dz = f.getStepZ();
		for (int k = -1; k <= 1; k++) {
			if (!d.air(x + dx * k, 0, z + dz * k)) {
				return false;
			}
		}
		d.set(x + dx, 0, z + dz, "car_front", f);
		d.set(x, 0, z, "car_cabin", f);
		d.set(x - dx, 0, z - dz, "car_rear", f);
		return true;
	}

	/** Marked parking bays in rows along x. */
	void parking(int x0, int z0, int x1, int z1, double full) {
		pave(x0, z0, x1, z1, ASPHALT);
		for (int z = z0 + 1; z + 4 <= z1; z += 10) {
			for (int x = x0 + 1; x <= x1 - 1; x++) {
				if ((x - x0) % 3 == 1) {
					for (int k = 0; k < 4; k++) {
						if (rng.chance(0.75) && d.air(x, 0, z + k)) {
							d.set(x, -1, z + k, "asphalt_line_white", Draft.N);
						}
					}
				} else if ((x - x0) % 3 == 2 && rng.chance(full)) {
					car(x, z + 1, rng.chance(0.5) ? Draft.N : Draft.S);
				}
			}
		}
		for (int i = 0; i < (x1 - x0) * (z1 - z0) / 160 + 1; i++) {
			d.put(rng.range(x0, x1), 0, rng.range(z0, z1), rng.pick("shopping_trolley", "traffic_cone", "garbage_bag", "old_tyre", "oil_stain", "storm_drain"), Draft.SIDES[rng.below(4)]);
		}
	}

	void lamps(int x0, int x1, int z, int step, Direction arm) {
		for (int x = x0; x <= x1; x += step) {
			lamp(x, z, arm, rng.unit());
		}
	}

	void lamp(int x, int z, Direction arm, double luck) {
		if (luck < 0.12 || !(bare(x, z) || d.air(x, 0, z))) {
			return;
		}
		d.set(x, 0, z, "highway_lamp_base", arm);
		int h = luck < 0.2 ? 3 : 6;
		for (int y = 1; y < h; y++) {
			d.set(x, y, z, "highway_lamp_post", arm);
		}
		if (h == 6) {
			d.set(x, 6, z, Draft.face("highway_lamp_head", arm).setValue(dev.hearthwild.block.LampBlock.LIT, luck > 0.5));
		}
	}

	/** A tall chain-link fence around the whole lot with gaps for gates, torn open in places. */
	void fence(boolean razor, int gateX, int gateHalf, double torn) {
		int w = d.w, dp = d.d;
		for (int i = 0; i < 2 * (w + dp) - 4; i++) {
			int x, z;
			if (i < w) {
				x = i;
				z = 0;
			} else if (i < w + dp - 1) {
				x = w - 1;
				z = i - w + 1;
			} else if (i < 2 * w + dp - 2) {
				x = 2 * w + dp - 3 - i;
				z = dp - 1;
			} else {
				x = 0;
				z = 2 * (w + dp) - 4 - i;
			}
			if (z == 0 && Math.abs(x - gateX) <= gateHalf || !bare(x, z)) {
				continue;
			}
			d.foot(x, z, x, z, "concrete_raw");
			boolean post = i % 6 == 0;
			double n = Mat.smooth(d.plan.x0 * 31L + 7, i / 4.0, 0, 0);
			if (!post && n < torn) {
				if (rng.chance(0.3)) {
					d.set(x, 0, z, "chain_link_fence");
				}
				continue;
			}
			d.set(x, 0, z, post ? "steel_post" : "chain_link_fence");
			d.set(x, 1, z, post ? "steel_post" : "chain_link_fence");
			d.set(x, 2, z, post ? "steel_post" : "chain_link_fence");
			if (razor) {
				d.set(x, 3, z, "razor_wire");
			}
		}
	}

	private String[] herbs() {
		return switch (region) {
			case BROADWOOD, ROLLING_MEADOWS, ASPEN_GROVE, BLOSSOM_VALE -> new String[] {"meadow_grass", "meadow_grass", "fescue", "tall_meadow_grass", "daisy", "bramble", "yarrow", "hazel_bush", "giant_hogweed", "fireweed"};
			case AMBERWOOD -> new String[] {"russet_bracken", "meadow_grass", "dry_grass", "autumn_shrub", "fescue", "leaf_litter_red", "leaf_litter_gold", "bramble"};
			case PINEWOOD, CONIFER_FOREST, HEATHER_MOOR -> new String[] {"bracken", "wood_fern", "fescue", "meadow_grass", "fireweed", "bramble", "moss_patch", "juniper_shrub"};
			case FROSTPINE, FROZEN_BARRENS, ALPINE_MEADOW, CRAGS -> new String[] {"fescue", "dry_grass", "juniper_shrub", "twigs", "fescue", "small_rocks"};
			case RAINFOREST, CYPRESS_SWAMP -> new String[] {"sword_fern", "monstera", "meadow_grass", "banana_plant", "wood_fern", "heliconia", "moss_patch", "sword_fern"};
			case DUNE_SEA, PAINTED_CANYON, GOLDEN_STEPPE -> new String[] {"dry_grass", "dry_grass", "sagebrush", "dry_shrub", "desert_marigold", "desert_rocks", "agave"};
			default -> new String[] {"dry_grass", "fescue", "meadow_grass", "lavender", "sagebrush", "tall_dry_grass"};
		};
	}

	/** Lets the local flora take over open ground, and break through paving in drifts. */
	void wild(double density) {
		String[] h = herbs();
		long seed = rng.next();
		density *= region.isFrozen() ? 0.45 : 1;
		String soil = region.isArid() ? null : "grass_block*4|mossy_ground|coarse_dirt";
		for (int x = 0; x < d.w; x++) {
			for (int z = 0; z < d.d; z++) {
				double n = Mat.smooth(seed, x / 6.0, 0, z / 6.0), u = Hash.unit(seed + 1, x, z);
				if (bare(x, z)) {
					if (soil != null) {
						d.set(x, -1, z, soil(soil));
					}
					if (u < density * (0.25 + 0.75 * n)) {
						sprout(x, z, h[(int) (Hash.unit(seed + 2, (int) (x + n * 9) / 5, (int) (z + n * 9) / 5) * 0.6 * h.length + Hash.unit(seed + 3, x, z) * 0.4 * h.length)]);
					}
				} else if (d.air(x, 0, z) && open(x, z) && n > 0.62 && u < 0.4 * density) {
					d.set(x, -1, z, region.isArid() ? "steppe_ground" : "mossy_ground");
					sprout(x, z, h[(int) (u / (0.4 * density) * Math.min(5, h.length))]);
				}
			}
		}
	}

	private static Mat soil(String s) {
		return Draft.mat(s);
	}

	/** Open to the sky as far as this plan is concerned. */
	private boolean open(int x, int z) {
		for (int y = 1; y < 12; y++) {
			if (!d.open(x, y, z)) {
				return false;
			}
		}
		return !d.air(x, 1, z);
	}

	private void sprout(int x, int z, String id) {
		var s = Draft.s(id);
		if (s.getBlock() instanceof net.minecraft.world.level.block.DoublePlantBlock) {
			if (!d.open(x, 1, z)) {
				return;
			}
			d.set(x, 1, z, s.setValue(net.minecraft.world.level.block.DoublePlantBlock.HALF, net.minecraft.world.level.block.state.properties.DoubleBlockHalf.UPPER));
		}
		d.set(x, 0, z, s);
	}

	/** Scattered trees on open ground, kept clear of walls. */
	void trees(int n, double vigour) {
		if (region.isArid()) {
			n /= 3;
		}
		for (int i = 0; i < n * 5 && n > 0; i++) {
			int x = 3 + rng.below(d.w - 6), z = 3 + rng.below(d.d - 6);
			boolean clear = true;
			for (int a = -2; a <= 2 && clear; a++) {
				for (int b = -2; b <= 2; b++) {
					clear &= bare(x + a, z + b);
				}
			}
			if (clear) {
				d.set(x, -1, z, "dirt");
				Decay.plantTree(d.plan, rng, d.wx(x, z), d.wy(0), d.wz(x, z), region, vigour * rng.range(0.5, 1.1));
				n--;
			}
		}
	}

	/** A walled bed with a clipped hedge that nobody has clipped for years. */
	void bed(int x0, int z0, int x1, int z1) {
		d.walls(x0, 0, z0, x1, 0, z1, "concrete_raw*3|concrete_mossy*2");
		for (int x = x0 + 1; x < x1; x++) {
			for (int z = z0 + 1; z < z1; z++) {
				d.set(x, 0, z, "loam");
				if (rng.chance(0.75)) {
					d.set(x, 1, z, region.isArid() ? "sagebrush" : rng.pick("boxwood", "bramble", "hydrangea", "fescue", "boxwood"));
				}
			}
		}
		d.foot(x0, z0, x1, z1, "dirt");
	}

	/** A round brick or concrete stack with a ladder and banded top. */
	void stack(int cx, int cz, int height, double foot, String mat) {
		Mat m = Draft.mat(mat);
		for (int y = -1; y <= height; y++) {
			double r = foot * (1 - 0.42 * Math.max(0, y) / height);
			boolean band = y > height - 9 && (height - y) / 3 % 2 == 0;
			int q = (int) Math.ceil(r);
			for (int x = -q; x <= q; x++) {
				for (int z = -q; z <= q; z++) {
					double e = Math.hypot(x, z);
					if (e <= r + 0.2) {
						boolean shell = e > r - 1.0;
						d.set(cx + x, y, cz + z, y == -1 || shell ? band ? Draft.s("red_concrete") : m.at(d.wx(cx + x, cz + z), y, d.wz(cx + x, cz + z)) : Draft.AIR);
						if (y == -1) {
							d.foot(cx + x, cz + z, cx + x, cz + z, "concrete_raw");
						}
					}
				}
			}
		}
		int front = cz - (int) Math.round(foot);
		for (int z = front; z < cz; z++) {
			d.set(cx, 0, z, Draft.AIR);
			d.set(cx, 1, z, Draft.AIR);
		}
		for (int y = 0; y < height; y++) {
			for (int z = cz + 1; z <= cz + 5; z++) {
				if (d.air(cx, y, z) && d.solid(cx, y, z + 1)) {
					d.set(cx, y, z, "steel_ladder", Draft.N);
					break;
				}
			}
		}
		d.fill(cx - 1, 0, cz, cx - 1, 0, cz, "concrete_rubble");
	}

	/** A vertical storage tank with a railing and stair ladder. */
	void tank(int cx, int cz, double r, int height, String mat) {
		Mat m = Draft.mat(mat);
		int q = (int) Math.ceil(r);
		for (int x = -q; x <= q; x++) {
			for (int z = -q; z <= q; z++) {
				double e = Math.hypot(x, z);
				if (e > r + 0.2) {
					continue;
				}
				d.set(cx + x, -1, cz + z, "concrete_raw");
				d.foot(cx + x, cz + z, cx + x, cz + z, "concrete_raw");
				for (int y = 0; y <= height; y++) {
					d.set(cx + x, y, cz + z, e > r - 1 || y == height ? m.at(d.wx(cx + x, cz + z), y, d.wz(cx + x, cz + z)) : Draft.AIR);
				}
				if (e > r - 0.8) {
					d.set(cx + x, height + 1, cz + z, "steel_railing");
				}
			}
		}
		for (int y = 0; y <= height; y++) {
			int z = cz - (int) Math.floor(r + 0.2) - 1;
			if (d.solid(cx, y, z + 1)) {
				d.set(cx, y, z, "steel_ladder", Draft.N);
			}
		}
		d.set(cx, height + 1, cz - (int) Math.floor(r + 0.2), Draft.AIR);
	}
}
