package dev.hearthwild.client;

import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.block.CatalogEntry;
import dev.hearthwild.block.HwBlocks;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.function.Predicate;
import net.fabricmc.fabric.api.client.model.loading.v1.ModelLoadingPlugin;
import net.fabricmc.fabric.api.client.model.loading.v1.wrapper.WrapperBlockStateModel;
import net.fabricmc.fabric.api.renderer.v1.mesh.MutableQuadView;
import net.fabricmc.fabric.api.renderer.v1.mesh.QuadEmitter;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.BlockAndTintGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/**
 * Marks the vertices of plants with how far the wind may move them. The amount is stored in the vertex alpha, between
 * 200 and 254; 255 stays put. Without our terrain shader that is invisible, because opaque and cut-out terrain is drawn
 * without blending and even 200/255 is well above the cut-out threshold.
 */
final class Sway {
	enum Kind {
		/** Whole crown moves together. */
		LEAVES,
		/** Rooted at the bottom of the block. */
		PLANT,
		/** Rooted below a stack of the same block. */
		TALL,
		/** Attached above a hanging chain of the same block. */
		HANGING,
		/** Clings to a surface; only trembles. */
		VINE,
	}

	private static final int MAX_CHAIN = 4;
	private static final Map<Block, Kind> KINDS = new IdentityHashMap<>();

	private Sway() {
	}

	static void register() {
		for (CatalogEntry e : HwBlocks.ENTRIES.values()) {
			if (e.sway != null) {
				KINDS.put(HwBlocks.get(e.id), Kind.valueOf(e.sway.toUpperCase(java.util.Locale.ROOT)));
			}
		}
		put(Kind.PLANT, Blocks.SHORT_GRASS, Blocks.FERN, Blocks.DANDELION, Blocks.POPPY, Blocks.BLUE_ORCHID, Blocks.ALLIUM, Blocks.AZURE_BLUET, Blocks.RED_TULIP,
			Blocks.ORANGE_TULIP, Blocks.WHITE_TULIP, Blocks.PINK_TULIP, Blocks.OXEYE_DAISY, Blocks.CORNFLOWER, Blocks.LILY_OF_THE_VALLEY, Blocks.WITHER_ROSE, Blocks.TORCHFLOWER,
			Blocks.WHEAT, Blocks.CARROTS, Blocks.POTATOES, Blocks.BEETROOTS, Blocks.OAK_SAPLING, Blocks.BIRCH_SAPLING, Blocks.SPRUCE_SAPLING, Blocks.JUNGLE_SAPLING,
			Blocks.ACACIA_SAPLING, Blocks.DARK_OAK_SAPLING, Blocks.CHERRY_SAPLING, Blocks.SWEET_BERRY_BUSH, Blocks.BUSH, Blocks.FIREFLY_BUSH, Blocks.SHORT_DRY_GRASS,
			Blocks.TALL_DRY_GRASS, Blocks.SEAGRASS, Blocks.NETHER_SPROUTS, Blocks.CRIMSON_ROOTS, Blocks.WARPED_ROOTS);
		put(Kind.TALL, Blocks.TALL_GRASS, Blocks.LARGE_FERN, Blocks.SUNFLOWER, Blocks.LILAC, Blocks.ROSE_BUSH, Blocks.PEONY, Blocks.PITCHER_PLANT, Blocks.SUGAR_CANE,
			Blocks.TALL_SEAGRASS, Blocks.KELP, Blocks.KELP_PLANT);
		put(Kind.HANGING, Blocks.HANGING_ROOTS, Blocks.PALE_HANGING_MOSS, Blocks.CAVE_VINES, Blocks.CAVE_VINES_PLANT, Blocks.SPORE_BLOSSOM);
		put(Kind.VINE, Blocks.VINE);
		net.minecraft.core.registries.BuiltInRegistries.BLOCK.stream().filter(b -> b instanceof LeavesBlock).forEach(b -> KINDS.putIfAbsent(b, Kind.LEAVES));
		ModelLoadingPlugin.register(ctx -> ctx.modifyBlockModelAfterBake().register((model, c) -> {
			Kind k = KINDS.get(c.state().getBlock());
			return k == null ? model : new Model(model, k);
		}));
	}

	private static void put(Kind k, Block... blocks) {
		for (Block b : blocks) {
			KINDS.putIfAbsent(b, k);
		}
	}

	private static int alpha(float sway) {
		return 254 - Math.round(Math.max(0, Math.min(1, sway)) * 54);
	}

	private static final class Model extends WrapperBlockStateModel {
		private static final int ENCLOSED = 1 << 6;
		private final Kind kind;

		Model(BlockStateModel wrapped, Kind kind) {
			super(wrapped);
			this.kind = kind;
		}

		@Override
		public void emitQuads(QuadEmitter emitter, BlockAndTintGetter view, BlockPos pos, BlockState state, RandomSource random, Predicate<@Nullable Direction> cullTest) {
			int chain = chain(view, pos, state);
			int buried = kind == Kind.LEAVES && HearthwildConfig.get().cullLeaves ? buried(view, pos) : 0;
			emitter.pushTransform(q -> mark(q, chain, buried));
			try {
				super.emitQuads(emitter, view, pos, state, random, cullTest);
			} finally {
				emitter.popTransform();
			}
		}

		@Override
		public @Nullable Object createGeometryKey(BlockAndTintGetter view, BlockPos pos, BlockState state, RandomSource random) {
			// The result depends on the neighbours, so it cannot be cached by model alone.
			return null;
		}

		/** How many blocks of the same plant lie between this one and its root. */
		private int chain(BlockAndTintGetter view, BlockPos pos, BlockState state) {
			if (kind != Kind.TALL && kind != Kind.HANGING) {
				return 0;
			}
			BlockPos.MutableBlockPos p = pos.mutable();
			int n = 0;
			while (n < MAX_CHAIN && KINDS.get(view.getBlockState(p.move(kind == Kind.TALL ? Direction.DOWN : Direction.UP)).getBlock()) == kind) {
				n++;
			}
			return n;
		}

		/**
		 * Bit set of the sides on which at least two more leaf blocks follow: nothing can look in that far. {@link #ENCLOSED} is
		 * added when there are leaves or solid blocks all around, so that the sprays inside the block cannot be seen either.
		 */
		private static int buried(BlockAndTintGetter view, BlockPos pos) {
			int bits = 0;
			int closed = 0;
			BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
			for (Direction d : Direction.values()) {
				BlockState next = view.getBlockState(p.setWithOffset(pos, d));
				if (next.getBlock() instanceof LeavesBlock) {
					closed++;
					if (view.getBlockState(p.move(d)).getBlock() instanceof LeavesBlock) {
						bits |= 1 << d.ordinal();
					}
				} else if (next.isSolidRender()) {
					closed++;
				}
			}
			return closed == 6 ? bits | ENCLOSED : bits;
		}

		private boolean mark(MutableQuadView q, int chain, int buried) {
			Direction face = q.cullFace();
			if (face == null ? (buried & ENCLOSED) != 0 : (buried >> face.ordinal() & 1) != 0) {
				return false;
			}
			for (int i = 0; i < 4; i++) {
				float y = Math.max(0, Math.min(1, q.y(i)));
				float s = switch (kind) {
					case LEAVES -> 0.34F;
					case PLANT -> y * y * 0.62F;
					case TALL -> (chain + y) / (MAX_CHAIN - 1F) * (chain + y) / 2.2F;
					case HANGING -> (chain + 1 - y) / (MAX_CHAIN + 1F);
					case VINE -> 0.06F;
				};
				q.color(i, q.color(i) & 0xFFFFFF | alpha(s) << 24);
			}
			return true;
		}
	}
}
