package dev.crumplezone.registry;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.block.RampBlock;
import dev.crumplezone.block.RoadBlock;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Roads to drive on and things to drive into. */
public final class ModBlocks {
	/** In creative-tab order. */
	public static final List<Block> ALL = new ArrayList<>();

	public static final Block ASPHALT = block("asphalt", Block::new, road());
	public static final Block ASPHALT_LINE = block("asphalt_line", p -> new RoadBlock(p, null, null), road());
	public static final Block ASPHALT_DOUBLE_LINE = block("asphalt_double_line", p -> new RoadBlock(p, null, null), road());
	public static final Block RAMP = block("ramp", RampBlock::new, road().mapColor(MapColor.COLOR_YELLOW).noOcclusion());
	public static final Block BARRIER = block("barrier", p -> new RoadBlock(p, barrier(false), barrier(true)),
			road().mapColor(MapColor.STONE).noOcclusion());
	public static final Block CRASH_WALL = block("crash_wall", Block::new, road().mapColor(MapColor.COLOR_YELLOW).strength(8, 1200));
	public static final Block TYRE_STACK = block("tyre_stack", p -> new RoadBlock(p, Shapes.box(0.0625, 0, 0.0625, 0.9375, 1, 0.9375), Shapes.box(0.0625, 0, 0.0625, 0.9375, 1, 0.9375)),
			properties().mapColor(MapColor.COLOR_BLACK).strength(0.8f).sound(SoundType.WOOL).noOcclusion());
	public static final Block CONE = block("traffic_cone", p -> new RoadBlock(p, Shapes.box(0.25, 0, 0.25, 0.75, 0.75, 0.75), Shapes.box(0.25, 0, 0.25, 0.75, 0.75, 0.75)),
			properties().mapColor(MapColor.COLOR_ORANGE).strength(0.1f).sound(SoundType.SCAFFOLDING).noOcclusion());

	private ModBlocks() {
	}

	private static BlockBehaviour.Properties properties() {
		return BlockBehaviour.Properties.of();
	}

	private static BlockBehaviour.Properties road() {
		return properties().mapColor(MapColor.COLOR_GRAY).strength(1.8f, 6).sound(SoundType.STONE);
	}

	private static VoxelShape barrier(boolean alongX) {
		VoxelShape foot = alongX ? Shapes.box(0.1875, 0, 0, 0.8125, 0.25, 1) : Shapes.box(0, 0, 0.1875, 1, 0.25, 0.8125);
		VoxelShape body = alongX ? Shapes.box(0.34375, 0.25, 0, 0.65625, 0.9375, 1) : Shapes.box(0, 0.25, 0.34375, 1, 0.9375, 0.65625);
		return Shapes.or(foot, body);
	}

	private static Block block(String name, Function<BlockBehaviour.Properties, Block> factory, BlockBehaviour.Properties properties) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, CrumpleZone.id(name));
		Block block = Registry.register(BuiltInRegistries.BLOCK, key, factory.apply(properties.setId(key)));
		ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, CrumpleZone.id(name));
		BlockItem item = Registry.register(BuiltInRegistries.ITEM, itemKey, new BlockItem(block, new Item.Properties().setId(itemKey).useBlockDescriptionPrefix()));
		item.registerBlocks(Item.BY_BLOCK, item);
		ALL.add(block);
		return block;
	}

	/** Loads the class, which does the registering. */
	public static void register() {
	}
}
