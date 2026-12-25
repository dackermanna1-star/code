package dev.crumplezone.block;

import com.mojang.serialization.MapCodec;
import dev.crumplezone.CrumpleZone;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.SlabBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

/** Things to drive on, and things to drive into. */
public final class RoadBlocks {
	public static final List<Item> ITEMS = new ArrayList<>();

	public static final Block ASPHALT = add("asphalt", Block::new, road());
	public static final Block ASPHALT_SLAB = add("asphalt_slab", SlabBlock::new, road());
	public static final Block ASPHALT_LINE = add("asphalt_line", Facing::new, road());
	public static final Block BARRIER = add("concrete_barrier", Barrier::new,
			BlockBehaviour.Properties.of().mapColor(MapColor.STONE).strength(1.4f, 6).requiresCorrectToolForDrops().sound(SoundType.STONE).noOcclusion());
	public static final Block TYRES = add("tyre_stack", TyreStack::new, BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_BLACK).strength(0.5f).sound(SoundType.WOOL).noOcclusion());
	public static final Block CONE = add("traffic_cone", Cone::new,
			BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_ORANGE).instabreak().sound(SoundType.CANDLE).noOcclusion().pushReaction(PushReaction.DESTROY));

	private RoadBlocks() {
	}

	private static BlockBehaviour.Properties road() {
		return BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_BLACK).strength(1.6f, 6).requiresCorrectToolForDrops().sound(SoundType.BASALT);
	}

	private static Block add(String name, Function<BlockBehaviour.Properties, Block> make, BlockBehaviour.Properties p) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, CrumpleZone.id(name));
		Block b = Registry.register(BuiltInRegistries.BLOCK, key, make.apply(p.setId(key)));
		ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, CrumpleZone.id(name));
		BlockItem item = new BlockItem(b, new Item.Properties().setId(itemKey).useBlockDescriptionPrefix());
		item.registerBlocks(Item.BY_BLOCK, item);
		ITEMS.add(Registry.register(BuiltInRegistries.ITEM, itemKey, item));
		return b;
	}

	public static void register() {
		// Loading the class is enough.
	}

	/** Remembers which way it was placed. */
	public static class Facing extends HorizontalDirectionalBlock {
		public static final MapCodec<Facing> CODEC = simpleCodec(Facing::new);

		public Facing(Properties p) {
			super(p);
			registerDefaultState(stateDefinition.any().setValue(FACING, Direction.NORTH));
		}

		@Override
		protected MapCodec<? extends HorizontalDirectionalBlock> codec() {
			return CODEC;
		}

		@Override
		public BlockState getStateForPlacement(BlockPlaceContext c) {
			return defaultBlockState().setValue(FACING, c.getHorizontalDirection().getOpposite());
		}

		@Override
		protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> b) {
			b.add(FACING);
		}
	}

	/** The sloped concrete wall from every motorway: runs across the direction you look when placing it. */
	public static class Barrier extends Facing {
		private static final VoxelShape ALONG_X = net.minecraft.world.phys.shapes.Shapes.or(Block.box(0, 0, 3, 16, 5, 13), Block.box(0, 5, 5.5, 16, 14, 10.5));
		private static final VoxelShape ALONG_Z = net.minecraft.world.phys.shapes.Shapes.or(Block.box(3, 0, 0, 13, 5, 16), Block.box(5.5, 5, 0, 10.5, 14, 16));

		public Barrier(Properties p) {
			super(p);
		}

		@Override
		protected VoxelShape getShape(BlockState s, BlockGetter level, BlockPos pos, CollisionContext c) {
			return s.getValue(FACING).getAxis() == Direction.Axis.Z ? ALONG_X : ALONG_Z;
		}
	}

	public static class TyreStack extends Block {
		private static final VoxelShape SHAPE = Block.box(1, 0, 1, 15, 16, 15);

		public TyreStack(Properties p) {
			super(p);
		}

		@Override
		protected VoxelShape getShape(BlockState s, BlockGetter level, BlockPos pos, CollisionContext c) {
			return SHAPE;
		}
	}

	public static class Cone extends Block {
		private static final VoxelShape SHAPE = net.minecraft.world.phys.shapes.Shapes.or(Block.box(3, 0, 3, 13, 1, 13), Block.box(5.5, 1, 5.5, 10.5, 12, 10.5));

		public Cone(Properties p) {
			super(p);
		}

		@Override
		protected VoxelShape getShape(BlockState s, BlockGetter level, BlockPos pos, CollisionContext c) {
			return SHAPE;
		}
	}
}
