package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Hash;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Site;
import dev.hearthwild.worldgen.HearthwildGenerator;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceSerializationContext;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;

/** Lanes of a village: paving that follows the ground, verges, lanterns and small street furniture. */
public final class StreetPiece extends StructurePiece {
	public static final StructurePieceType TYPE = (ctx, tag) -> new StreetPiece(tag);

	StreetPiece(Site s) {
		super(TYPE, 0, new BoundingBox(s.x - s.radius - 8, s.y - 40, s.z - s.radius - 8, s.x + s.radius + 8, s.y + 60, s.z + s.radius + 8));
	}

	private StreetPiece(CompoundTag tag) {
		super(TYPE, tag);
	}

	@Override
	protected void addAdditionalSaveData(StructurePieceSerializationContext ctx, CompoundTag tag) {
	}

	@Override
	public void postProcess(WorldGenLevel level, StructureManager structures, ChunkGenerator generator, RandomSource random, BoundingBox box, ChunkPos chunk, BlockPos origin) {
		Landscape land = generator instanceof HearthwildGenerator g ? g.landscape() : null;
		Site site = land == null ? null : land.sites().near(boundingBox.getCenter().getX(), boundingBox.getCenter().getZ());
		if (site == null) {
			return;
		}
		Region r = site.region;
		Mat main = Draft.mat(r.isArid() ? "smooth_sandstone*2|cut_sandstone*3|sandstone*2|gravel_path*2" : r.isFrozen() || r.isForest() ? "mossy_cobble_setts*3|cobble_setts*3|gravel_path*3|trodden_path" : "cobble_setts*6|mossy_cobble_setts*2|gravel_path*2|flagstones");
		Mat side = Draft.mat(r.isArid() ? "gravel_path*3|trodden_path*2|sandstone" : "gravel_path*4|trodden_path*3|mossy_cobble_setts");
		BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
		for (int x = Math.max(box.minX(), boundingBox.minX()); x <= Math.min(box.maxX(), boundingBox.maxX()); x++) {
			for (int z = Math.max(box.minZ(), boundingBox.minZ()); z <= Math.min(box.maxZ(), boundingBox.maxZ()); z++) {
				double best = 1e9;
				int lane = -1;
				for (int i = 0; i < site.lanes().size(); i++) {
					double e = site.lanes().get(i).edge(x + 0.5, z + 0.5);
					if (e < best) {
						best = e;
						lane = i;
					}
				}
				if (best > 2.6 || onPlot(site, x, z)) {
					continue;
				}
				int y = level.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z);
				BlockState ground = level.getBlockState(p.set(x, y - 1, z));
				if (!level.getBlockState(p.set(x, y, z)).getFluidState().isEmpty() || !ground.isSolidRender() && !ground.is(net.minecraft.tags.BlockTags.DIRT)) {
					continue;
				}
				double ragged = Hash.unit(site.seed, x, z);
				if (best < 0.1 - 0.5 * ragged || best < 0.6 && ragged < 0.4) {
					level.setBlock(p.set(x, y - 1, z), (lane == 0 ? main : side).at(x, y, z), Block.UPDATE_CLIENTS);
					continue;
				}
				Site.Lane l = site.lanes().get(lane);
				double along = l.alongX() ? x : z;
				double across = (l.alongX() ? z : x) - l.at(along);
				if (best >= 0.6 && best < 1.7 && Math.floorMod((int) along, 17) == (across > 0 ? 3 : 11) && clear(level, p, x, y, z)) {
					Direction in = l.alongX() ? across > 0 ? Direction.NORTH : Direction.SOUTH : across > 0 ? Direction.WEST : Direction.EAST;
					furnish(level, p, x, y, z, in, r, ragged, lane == 0);
				}
			}
		}
	}

	private static boolean clear(WorldGenLevel level, BlockPos.MutableBlockPos p, int x, int y, int z) {
		return level.getBlockState(p.set(x, y, z)).canBeReplaced() && level.getBlockState(p.set(x, y + 1, z)).canBeReplaced();
	}

	private static void put(WorldGenLevel level, int x, int y, int z, BlockState s) {
		BlockPos p = new BlockPos(x, y, z);
		level.setBlock(p, s, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
		if (Blueprint.joins(s)) {
			level.getChunk(p).markPosForPostprocessing(p);
		}
	}

	private static void furnish(WorldGenLevel level, BlockPos.MutableBlockPos p, int x, int y, int z, Direction in, Region r, double u, boolean main) {
		if (u < 0.62 || main) {
			boolean stone = main && !r.isForest();
			if (stone) {
				put(level, x, y, z, Draft.face("street_lamp_base", in));
				put(level, x, y + 1, z, Draft.face("street_lamp_post", in));
				put(level, x, y + 2, z, Draft.face("street_lantern", in));
			} else {
				put(level, x, y, z, Draft.s("timber_post"));
				put(level, x, y + 1, z, Draft.s("timber_post"));
				put(level, x, y + 2, z, Draft.s("lantern"));
			}
		} else {
			String id = u < 0.72 ? "park_bench" : u < 0.8 ? "flower_pot_clay" : u < 0.88 ? "rain_barrel" : u < 0.94 ? "wheelbarrow" : "sacks";
			put(level, x, y, z, Draft.face(id, in));
		}
	}

	private static boolean onPlot(Site site, int x, int z) {
		for (Plot q : site.plots()) {
			if (q.distance(x + 0.5, z + 0.5) <= 0) {
				return true;
			}
		}
		return false;
	}
}
