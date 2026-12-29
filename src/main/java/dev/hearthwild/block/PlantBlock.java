package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.InsideBlockEffectApplier;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ScheduledTickAccess;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.BonemealableBlock;
import net.minecraft.world.level.block.DoublePlantBlock;
import net.minecraft.world.level.block.SimpleWaterloggedBlock;
import net.minecraft.world.level.block.VegetationBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.level.material.Fluids;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/** Single-block ground plants and shrubs. */
public class PlantBlock extends VegetationBlock {
	/** Where a plant may root. */
	public enum Soil {
		SOIL, ANY, WET;

		static Soil of(String s) {
			return switch (s) {
				case "any" -> ANY;
				case "wet" -> WET;
				default -> SOIL;
			};
		}

		boolean accepts(BlockState state, BlockGetter level, BlockPos pos) {
			if (state.is(BlockTags.DIRT) || state.is(HwBlocks.PLANT_SOIL)) {
				return true;
			}
			return this != SOIL && (state.is(BlockTags.SAND) || state.is(BlockTags.BASE_STONE_OVERWORLD) || state.isFaceSturdy(level, pos, Direction.UP));
		}
	}

	protected final VoxelShape shape;
	private final Soil soil;
	private final boolean prickly;

	public PlantBlock(VoxelShape shape, Soil soil, boolean prickly, Properties properties) {
		super(properties);
		this.shape = shape;
		this.soil = soil;
		this.prickly = prickly;
	}

	@Override
	protected MapCodec<? extends VegetationBlock> codec() {
		return simpleCodec(p -> new PlantBlock(shape, soil, prickly, p));
	}

	@Override
	protected boolean mayPlaceOn(BlockState state, BlockGetter level, BlockPos pos) {
		return soil.accepts(state, level, pos);
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
		return shape;
	}

	@Override
	protected void entityInside(BlockState state, Level level, BlockPos pos, Entity entity, InsideBlockEffectApplier effects, boolean moved) {
		if (prickly && entity.getType() != EntityType.ITEM) {
			entity.hurt(level.damageSources().cactus(), 1);
		}
	}

	/** Two-block grasses and flowers. */
	public static class Tall extends DoublePlantBlock {
		private final Soil soil;

		public Tall(Soil soil, Properties properties) {
			super(properties);
			this.soil = soil;
		}

		@Override
		public MapCodec<? extends DoublePlantBlock> codec() {
			return simpleCodec(p -> new Tall(soil, p));
		}

		@Override
		protected boolean mayPlaceOn(BlockState state, BlockGetter level, BlockPos pos) {
			return soil.accepts(state, level, pos);
		}
	}

	/** Emergent plants that stand on the bank or in shallow water. */
	public static final class Reed extends Tall implements SimpleWaterloggedBlock {
		public static final BooleanProperty WATERLOGGED = BlockStateProperties.WATERLOGGED;

		public Reed(Properties properties) {
			super(Soil.WET, properties);
			registerDefaultState(defaultBlockState().setValue(WATERLOGGED, false));
		}

		@Override
		public MapCodec<? extends DoublePlantBlock> codec() {
			return simpleCodec(Reed::new);
		}

		@Override
		protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
			super.createBlockStateDefinition(builder.add(WATERLOGGED));
		}

		@Override
		public @Nullable BlockState getStateForPlacement(BlockPlaceContext context) {
			BlockState s = super.getStateForPlacement(context);
			FluidState f = context.getLevel().getFluidState(context.getClickedPos());
			boolean dryAbove = context.getLevel().getFluidState(context.getClickedPos().above()).isEmpty();
			return s == null || !dryAbove ? null : s.setValue(WATERLOGGED, f.is(FluidTags.WATER) && f.isSource());
		}

		@Override
		protected BlockState updateShape(BlockState state, LevelReader level, ScheduledTickAccess ticks, BlockPos pos, Direction dir, BlockPos otherPos, BlockState other, RandomSource random) {
			if (state.getValue(WATERLOGGED)) {
				ticks.scheduleTick(pos, Fluids.WATER, Fluids.WATER.getTickDelay(level));
			}
			return super.updateShape(state, level, ticks, pos, dir, otherPos, other, random);
		}

		@Override
		protected FluidState getFluidState(BlockState state) {
			return state.getValue(WATERLOGGED) && state.getValue(HALF) == DoubleBlockHalf.LOWER ? Fluids.WATER.getSource(false) : super.getFluidState(state);
		}
	}

	/** Grows into one of the mod's procedural trees. */
	public static final class Sapling extends PlantBlock implements BonemealableBlock {
		private final String tree;

		public Sapling(VoxelShape shape, String tree, Properties properties) {
			super(shape, Soil.SOIL, false, properties);
			this.tree = tree;
		}

		@Override
		protected MapCodec<? extends VegetationBlock> codec() {
			return simpleCodec(p -> new Sapling(shape, tree, p));
		}

		@Override
		protected void randomTick(BlockState state, ServerLevel level, BlockPos pos, RandomSource random) {
			if (level.getMaxLocalRawBrightness(pos.above()) >= 9 && random.nextInt(14) == 0) {
				performBonemeal(level, random, pos, state);
			}
		}

		@Override
		public boolean isValidBonemealTarget(LevelReader level, BlockPos pos, BlockState state) {
			return true;
		}

		@Override
		public boolean isBonemealSuccess(Level level, RandomSource random, BlockPos pos, BlockState state) {
			return random.nextFloat() < 0.4F;
		}

		@Override
		public void performBonemeal(ServerLevel level, RandomSource random, BlockPos pos, BlockState state) {
			HwBlocks.treeGrower.grow(tree, level, pos, random);
		}
	}
}
