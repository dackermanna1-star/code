package dev.hearthwild.worldgen.build;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.worldgen.tree.Species;
import dev.hearthwild.worldgen.tree.TreeGrowth;
import java.util.Map;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.VineBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Time's work on a finished blueprint: collapse, broken glass, stains, litter and plants moving in. */
final class Decay {
	private static final Direction[] FLAT = Draft.SIDES;
	private static final BlockState AIR = Blocks.AIR.defaultBlockState();
	private static final Map<String, String> MOSS = Map.of("concrete_raw", "concrete_mossy", "concrete_stained", "concrete_mossy", "concrete_cracked", "concrete_mossy", "concrete_formed", "concrete_mossy",
		"red_bricks", "mossy_red_bricks", "weathered_bricks", "mossy_red_bricks", "asphalt", "asphalt_mossy", "asphalt_worn", "asphalt_mossy", "limestone_ashlar", "mossy_limestone_ashlar");

	private final Blueprint p;
	private final Rng rng;
	private final long seed;

	private Decay(Blueprint p, Rng rng) {
		this.p = p;
		this.rng = rng;
		this.seed = rng.next();
	}

	/** Light wear for places people still look after: a little ivy and dust. */
	static void lived(Blueprint p, Rng rng) {
		Decay d = new Decay(p, rng);
		if (rng.chance(0.35)) {
			d.ivy(Draft.s("ivy"), 0.42, 7);
		}
		d.supports();
	}

	record Ruin(double glass, double collapse, double litter, double moss, double ivy, double stains, boolean trees, Region region) {
		static Ruin of(Region r, Rng rng) {
			double wet = r.isArid() ? 0.1 : r == Region.RAINFOREST || r == Region.CYPRESS_SWAMP ? 1.4 : r.isFrozen() ? 0.35 : 1;
			return new Ruin(rng.range(0.35, 0.65), rng.range(0.5, 1.2), 1, 0.8 * wet, 0.55 * wet, 1, !r.isArid(), r);
		}
	}

	static void abandoned(Blueprint p, Rng rng, Ruin ruin, int ground) {
		Decay d = new Decay(p, rng);
		d.collapse(ruin, ground);
		d.glass(ruin.glass);
		d.moss(ruin.moss, ground);
		d.litter(ruin);
		d.stains(ruin);
		if (ruin.ivy > 0.1) {
			BlockState vine = Draft.s(ruin.region == Region.AMBERWOOD ? "autumn_creeper" : "ivy");
			d.ivy(vine, 0.62 - 0.3 * ruin.ivy, 26);
		}
		d.supports();
	}

	private interface Cell {
		void at(int x, int y, int z, BlockState s);
	}

	private void each(Cell c) {
		for (int x = p.x0; x < p.x0 + p.w; x++) {
			for (int z = p.z0; z < p.z0 + p.d; z++) {
				for (int y = p.y0; y < p.y0 + p.h; y++) {
					BlockState s = p.get(x, y, z);
					if (s != null) {
						c.at(x, y, z, s);
					}
				}
			}
		}
	}

	private double noise(double scale, int x, int y, int z, int salt) {
		return Mat.smooth(seed + salt, x / scale, y / scale, z / scale);
	}

	/** Brings down parts of roofs and floors and leaves the rubble where it fell. */
	private void collapse(Ruin ruin, int ground) {
		int n = (int) Math.round(ruin.collapse * (p.w * p.d) / 1700.0);
		String[] rubble = {"concrete_rubble", "brick_rubble", "plaster_debris"};
		for (int i = 0; i < n; i++) {
			int x = p.x0 + rng.below(p.w), z = p.z0 + rng.below(p.d);
			int top = p.y0 + p.h - 1;
			while (top > ground + 2 && !p.solid(x, top, z)) {
				top--;
			}
			if (top <= ground + 2) {
				continue;
			}
			double r = rng.range(1.8, 4.2);
			int floors = rng.chance(0.4) ? 2 : 1;
			int y = top;
			int fell = 0;
			for (int f = 0; f < floors && y > ground; f++) {
				for (int dx = -5; dx <= 5; dx++) {
					for (int dz = -5; dz <= 5; dz++) {
						double q = Math.hypot(dx, dz) + 1.6 * (noise(1.7, x + dx, y, z + dz, 3) - 0.5);
						if (q < r && !p.isKept(x + dx, z + dz)) {
							for (int dy = -1; dy <= 1; dy++) {
								BlockState s = p.get(x + dx, y + dy, z + dz);
								if (s != null && !s.isAir() && y + dy > ground) {
									p.set(x + dx, y + dy, z + dz, AIR);
									fell++;
								}
							}
						}
					}
				}
				y--;
				while (y > ground && !p.solid(x, y, z)) {
					y--;
				}
				r *= 0.8;
			}
			// The heap: a rough cone on the floor below, with reinforcing bars sticking out.
			for (int dx = -5; dx <= 5; dx++) {
				for (int dz = -5; dz <= 5; dz++) {
					if (p.isKept(x + dx, z + dz)) {
						continue;
					}
					double q = Math.hypot(dx, dz);
					int h = (int) Math.floor(Math.min(3, fell / 40.0 + 1) * (1 - q / (r + 2)) + Hash.unit(seed, x + dx, z + dz) * 0.9);
					int by = y + 1;
					while (by > ground - 6 && p.isAir(x + dx, by - 1, z + dz)) {
						by--;
					}
					for (int k = 0; k < h; k++) {
						if (p.isAir(x + dx, by + k, z + dz)) {
							p.set(x + dx, by + k, z + dz, Draft.s(rng.chance(0.5) ? "concrete_cracked" : rng.chance(0.5) ? "concrete_raw" : "gravel"));
						}
					}
					if (h >= 0 && q < r + 1.5 && p.isAir(x + dx, by + h, z + dz) && p.solid(x + dx, by + h - 1, z + dz)) {
						p.set(x + dx, by + h, z + dz, Draft.s(rng.pick(rubble)));
					}
				}
			}
			if (ruin.trees && y <= ground && rng.chance(0.6)) {
				tree(x, y + 1, z, ruin.region, 0.25);
			}
		}
	}

	static void plantTree(Blueprint p, Rng rng, int x, int y, int z, Region r, double vigour) {
		new Decay(p, rng).tree(x, y, z, r, vigour);
	}

	private void tree(int x, int y, int z, Region r, double vigour) {
		Species sp = switch (r) {
			case AMBERWOOD -> Species.MAPLE_ORANGE;
			case PINEWOOD, ALPINE_MEADOW, HEATHER_MOOR -> Species.PINE;
			case CONIFER_FOREST, FROSTPINE, FROZEN_BARRENS -> Species.SPRUCE;
			case RAINFOREST -> Species.JUNGLE;
			case OLIVE_COAST -> Species.OLIVE;
			case BLOSSOM_VALE -> Species.BLOSSOM;
			case GOLDEN_STEPPE, PAINTED_CANYON, DUNE_SEA -> Species.ACACIA;
			default -> rng.chance(0.6) ? Species.BIRCH : Species.BEECH;
		};
		TreeGrowth.grow(sp, rng.next(), vigour, x, y, z, TreeGrowth.Dress.NONE, new TreeGrowth.Sink() {
			@Override
			public boolean wood(int a, int b, int c, BlockState s) {
				if (free(a, b, c) || p.get(a, b, c) != null && p.get(a, b, c).getBlock() instanceof net.minecraft.world.level.block.LeavesBlock) {
					p.set(a, b, c, s);
					return true;
				}
				return false;
			}

			@Override
			public boolean leaf(int a, int b, int c, BlockState s) {
				if (free(a, b, c)) {
					p.set(a, b, c, s);
					return true;
				}
				return false;
			}

			@Override
			public boolean free(int a, int b, int c) {
				return p.open(a, b, c) && !p.isKept(a, c);
			}

			@Override
			public boolean solid(int a, int b, int c) {
				return p.solid(a, b, c);
			}
		});
	}

	private void glass(double chance) {
		BlockState shards = Draft.s("broken_glass");
		each((x, y, z, s) -> {
			Block b = s.getBlock();
			String id = HwBlocks.idOf(b);
			String broken = id == null ? null : switch (id) {
				case "industrial_window_pane" -> "broken_industrial_window_pane";
				case "industrial_window" -> "broken_industrial_window";
				case "curtain_wall_glass" -> "grimy_curtain_wall";
				case "curtain_wall_glass_pane" -> "grimy_curtain_wall_pane";
				default -> null;
			};
			boolean glass = broken != null || b instanceof IronBarsBlock && b != Blocks.IRON_BARS && (id == null || id.contains("window"));
			if (!glass) {
				return;
			}
			double n = 0.5 * noise(5, x, y, z, 11) + 0.5 * Hash.unit(seed + 12, x, y, z);
			if (n < 0.28 + 0.32 * chance) {
				if (n < 0.16 + 0.24 * chance) {
					p.set(x, y, z, AIR);
				} else if (id != null && id.startsWith("curtain")) {
					p.set(x, y, z, Draft.s(id.endsWith("_pane") ? "shattered_curtain_wall_pane" : "shattered_curtain_wall"));
				} else if (broken != null) {
					p.set(x, y, z, Draft.s(broken));
				}
				for (Direction d : FLAT) {
					int fx = x + d.getStepX(), fz = z + d.getStepZ(), fy = y;
					if (!p.isAir(fx, fy, fz) || rng.chance(0.5)) {
						continue;
					}
					while (fy > p.y0 && p.isAir(fx, fy - 1, fz)) {
						fy--;
					}
					if (y - fy < 5 && p.solid(fx, fy - 1, fz)) {
						p.set(fx, fy, fz, shards);
					}
				}
			} else if (broken != null && broken.startsWith("grimy") && n < 0.62) {
				p.set(x, y, z, Draft.s(broken));
			}
		});
	}

	/** Moss climbs from the ground on damp faces that see the sky. */
	private void moss(double amount, int ground) {
		each((x, y, z, s) -> {
			String id = HwBlocks.idOf(s.getBlock());
			String moss = id == null ? null : MOSS.get(id);
			if (moss == null) {
				return;
			}
			double h = Math.max(0, y - ground);
			double n = noise(4.5, x, y, z, 21);
			if (n < amount * (0.52 - h * 0.022) && exposed(x, y, z)) {
				p.set(x, y, z, Draft.s(moss));
			}
		});
	}

	private boolean exposed(int x, int y, int z) {
		if (p.get(x, y + 1, z) == null) {
			return true;
		}
		for (Direction d : FLAT) {
			if (p.get(x + d.getStepX(), y, z + d.getStepZ()) == null) {
				return true;
			}
		}
		return false;
	}

	/** Dust, paper and rubble on the floors of each room, thicker in corners, sparse along walking routes. */
	private void litter(Ruin ruin) {
		for (Room r : p.rooms) {
			String extra = switch (r.use) {
				case "office", "classroom", "reception", "archive", "command", "library" -> "scattered_papers";
				case "factory", "workshop", "garage", "plant" -> "oil_stain";
				case "ward", "surgery", "lab", "corridor" -> "plaster_debris";
				default -> "floor_dust";
			};
			boolean paper = extra.equals("scattered_papers");
			for (int x = r.x0; x <= r.x1; x++) {
				for (int z = r.z0; z <= r.z1; z++) {
					int wx = r.d.wx(x, z), wz = r.d.wz(x, z), wy = r.d.wy(r.y);
					if (!p.isAir(wx, wy, wz) || !p.solid(wx, wy - 1, wz)) {
						continue;
					}
					double n = noise(2.6, wx, wy, wz, 31), u = Hash.unit(seed + 32, wx, wy, wz);
					boolean edge = x == r.x0 || x == r.x1 || z == r.z0 || z == r.z1;
					double c = ruin.litter * (edge ? 0.34 : 0.16) + (n > 0.62 ? 0.3 : 0);
					if (u > c) {
						continue;
					}
					double k = u / c;
					String id = k < 0.3 ? "floor_dust" : k < 0.55 ? extra : k < 0.68 ? "floor_cracks" : k < 0.78 ? "plaster_debris" : k < 0.86 ? "water_stain" : k < 0.93 ? paper ? "scattered_papers" : "concrete_rubble" : "leaf_litter_brown";
					p.set(wx, wy, wz, Draft.s(id));
				}
			}
			// Webs in the upper corners.
			int top = r.y + r.h - 1;
			for (int[] c : new int[][] {{r.x0, r.z0, 0}, {r.x1, r.z0, 1}, {r.x1, r.z1, 2}, {r.x0, r.z1, 3}}) {
				if (r.d.air(c[0], top, c[1]) && rng.chance(0.4)) {
					r.d.set(c[0], top, c[1], "corner_web", Draft.SIDES[c[2]]);
				}
			}
		}
	}

	/** Cracks, rust, graffiti and moss decals on inside walls. */
	private void stains(Ruin ruin) {
		for (Room r : p.rooms) {
			int n = Math.max(1, (r.w() + r.l()) / 7);
			for (int i = 0; i < n; i++) {
				if (!rng.chance(0.62 * ruin.stains)) {
					continue;
				}
				double u = rng.unit();
				String id = u < 0.38 ? "wall_cracks" : u < 0.62 ? "rust_streaks" : u < 0.85 ? "wall_moss" : "graffiti";
				r.mountAt(id, u > 0.85 ? 1 : rng.below(Math.max(1, r.h)), 1);
			}
		}
	}

	/** Climbers rooted at the foot of outside walls, thinning with height. */
	private void ivy(BlockState vine, double threshold, int reach) {
		for (int x = p.x0; x < p.x0 + p.w; x++) {
			for (int z = p.z0; z < p.z0 + p.d; z++) {
				double patch = noise(6.5, x, 0, z, 41);
				if (patch < threshold) {
					continue;
				}
				int climb = (int) (reach * (patch - threshold) / (1 - threshold) * (0.6 + 0.8 * Hash.unit(seed + 42, x, z)));
				for (Direction d : FLAT) {
					int bx = x + d.getStepX(), bz = z + d.getStepZ();
					int y = p.y0;
					while (y < p.y0 + p.h - 1 && !(p.get(x, y, z) == null && p.solid(bx, y, bz) && y >= footY(x, z))) {
						y++;
					}
					for (int k = 0; k <= climb && y + k < p.y0 + p.h; k++) {
						BlockState old = p.get(x, y + k, z);
						if (!p.solid(bx, y + k, bz) || old != null && old.getBlock() != vine.getBlock() || Hash.unit(seed + 43, x, y + k, z) < 0.12 + 0.3 * k / (climb + 1.0)) {
							if (k > 2) {
								break;
							}
							continue;
						}
						p.set(x, y + k, z, (old == null ? vine : old).setValue(VineBlock.getPropertyForFace(d), true));
					}
				}
			}
		}
	}

	private int footY(int x, int z) {
		return p.ground;
	}

	/** Removes loose items that lost whatever held them, so nothing floats or pops off when the chunk loads. */
	private void supports() {
		for (int pass = 0; pass < 2; pass++) {
			each((x, y, z, s) -> {
				switch (HwBlocks.kindOf(s.getBlock())) {
					case "wall", "wall_lamp", "wall_container" -> {
						Direction f = Draft.facingOf(s);
						drop(x, y, z, p.get(x - f.getStepX(), y, z - f.getStepZ()));
					}
					case "prop", "container", "lamp", "flat", "flat_facing", "puddle", "chimney" -> drop(x, y, z, p.get(x, y - 1, z));
					case "ceiling", "ceiling_lamp" -> drop(x, y, z, p.get(x, y + 1, z));
					default -> {
					}
				}
			});
		}
	}

	private void drop(int x, int y, int z, BlockState support) {
		if (support != null && support.isAir()) {
			p.set(x, y, z, AIR);
		}
	}
}
