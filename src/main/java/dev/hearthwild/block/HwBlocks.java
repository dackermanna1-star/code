package dev.hearthwild.block;

import dev.hearthwild.Hearthwild;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.fabricmc.fabric.api.object.builder.v1.block.entity.FabricBlockEntityTypeBuilder;
import net.fabricmc.fabric.api.registry.CompostingChanceRegistry;
import net.fabricmc.fabric.api.registry.FlammableBlockRegistry;
import net.fabricmc.fabric.api.registry.StrippableBlockRegistry;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Registry;
import net.minecraft.core.particles.ColorParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.TagKey;
import net.minecraft.util.RandomSource;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.FenceBlock;
import net.minecraft.world.level.block.FenceGateBlock;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.LadderBlock;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.SlabBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.TintedParticleLeavesBlock;
import net.minecraft.world.level.block.UntintedParticleLeavesBlock;
import net.minecraft.world.level.block.TransparentBlock;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.WallBlock;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockSetType;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.world.level.block.state.properties.WoodType;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Registers every block of the catalogue and resolves blocks by name for world generation. */
public final class HwBlocks {
	/** Lets saplings reach the tree generator without the block package depending on world generation. */
	public interface TreeGrower {
		void grow(String tree, ServerLevel level, BlockPos pos, RandomSource random);
	}

	public static final TagKey<Block> PLANT_SOIL = TagKey.create(Registries.BLOCK, Hearthwild.id("plant_soil"));
	public static final TagKey<Block> HOLDS_PUDDLES = TagKey.create(Registries.BLOCK, Hearthwild.id("holds_puddles"));
	static final SoundType METAL = SoundType.COPPER_BULB;
	public static final Map<String, CatalogEntry> ENTRIES = new LinkedHashMap<>();
	private static final Map<String, Block> BY_ID = new LinkedHashMap<>();
	private static final Map<Block, CatalogEntry> BY_BLOCK = new java.util.IdentityHashMap<>();
	private static final Map<String, BlockState> STATES = new ConcurrentHashMap<>();
	public static BlockEntityType<StorageBlockEntity> STORAGE;
	public static TreeGrower treeGrower = (tree, level, pos, random) -> { };

	private HwBlocks() {
	}

	public static void register() {
		List<Block> storage = new ArrayList<>();
		for (CatalogEntry e : CatalogEntry.load()) {
			Block b = create(e);
			ENTRIES.put(e.id, e);
			BY_ID.put(e.id, b);
			BY_BLOCK.put(b, e);
			if (b instanceof StorageBlock) {
				storage.add(b);
			}
			behaviour(e, b);
		}
		STORAGE = Registry.register(BuiltInRegistries.BLOCK_ENTITY_TYPE, Hearthwild.id("storage"), FabricBlockEntityTypeBuilder.create(StorageBlockEntity::new, storage.toArray(Block[]::new)).build());
		for (String w : List.of("beech", "maple", "pine", "willow", "olive", "kapok")) {
			StrippableBlockRegistry.register(BY_ID.get(w + "_log"), BY_ID.get("stripped_" + w + "_log"));
		}
		tab("nature", "mossy_ground");
		tab("timber", "maple_planks");
		tab("materials", "red_bricks");
		tab("objects", "street_lantern");
	}

	private static void tab(String name, String icon) {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, Hearthwild.id(name), FabricItemGroup.builder()
			.title(Component.translatable("itemGroup.hearthwild." + name))
			.icon(() -> BY_ID.get(icon).asItem().getDefaultInstance())
			.displayItems((params, out) -> ENTRIES.values().stream().filter(e -> e.tab.equals(name)).forEach(e -> out.accept(BY_ID.get(e.id))))
			.build());
	}

	// ------------------------------------------------------------------ lookup

	/** Catalogue id of one of the mod's own blocks, or null. */
	public static String idOf(Block b) {
		CatalogEntry e = BY_BLOCK.get(b);
		return e == null ? null : e.id;
	}

	/** Catalogue kind of one of the mod's own blocks, or an empty string. */
	public static String kindOf(Block b) {
		CatalogEntry e = BY_BLOCK.get(b);
		return e == null ? "" : e.kind;
	}

	public static boolean isPlant(Block b) {
		return b instanceof PlantBlock || b instanceof net.minecraft.world.level.block.VegetationBlock;
	}

	public static boolean has(String id) {
		return BY_ID.containsKey(id);
	}

	public static Block get(String id) {
		Block b = BY_ID.get(id);
		if (b != null) {
			return b;
		}
		Identifier key = Identifier.withDefaultNamespace(id);
		return BuiltInRegistries.BLOCK.getOptional(key).orElseThrow(() -> new IllegalArgumentException("Unknown block " + id));
	}

	/** Resolves {@code name} or {@code name[prop=value,...]}; names are looked up in this mod first, then in vanilla. */
	public static BlockState state(String spec) {
		BlockState s = STATES.get(spec);
		if (s == null) {
			s = parse(spec);
			STATES.put(spec, s);
		}
		return s;
	}

	private static BlockState parse(String spec) {
		int k = spec.indexOf('[');
		if (k < 0) {
			return get(spec).defaultBlockState();
		}
		BlockState s = get(spec.substring(0, k)).defaultBlockState();
		StateDefinition<Block, BlockState> def = s.getBlock().getStateDefinition();
		for (String pair : spec.substring(k + 1, spec.length() - 1).split(",")) {
			String[] kv = pair.split("=");
			Property<?> p = def.getProperty(kv[0]);
			if (p == null) {
				throw new IllegalArgumentException("No property " + kv[0] + " in " + spec);
			}
			s = with(s, p, kv[1], spec);
		}
		return s;
	}

	private static <T extends Comparable<T>> BlockState with(BlockState s, Property<T> p, String value, String spec) {
		return s.setValue(p, p.getValue(value).orElseThrow(() -> new IllegalArgumentException("Bad value in " + spec)));
	}

	// ------------------------------------------------------------------ construction

	private static Block create(CatalogEntry e) {
		VoxelShape shape = PropBlock.shape(e.shape);
		boolean wood = e.mat.equals("wood");
		BlockBehaviour.Properties p = properties(e);
		Function<BlockBehaviour.Properties, Block> f = switch (e.kind) {
			case "cube", "soil" -> Block::new;
			case "path", "plain" -> q -> new ShapedBlock(shape, q);
			case "facing_cube", "prop", "ceiling", "frond" -> q -> new PropBlock(shape, q);
			case "chimney" -> q -> new ChimneyBlock(shape, q);
			case "ghost" -> q -> new PropBlock(shape, q.noCollision());
			case "pillar" -> RotatedPillarBlock::new;
			case "post" -> q -> new AxisBlock(e.radius, q);
			case "stairs" -> q -> new StairBlock(BY_ID.get(e.of).defaultBlockState(), q);
			case "slab" -> SlabBlock::new;
			case "stone_wall" -> WallBlock::new;
			case "fence" -> FenceBlock::new;
			case "railing" -> RailingBlock::new;
			case "gate" -> q -> new FenceGateBlock(WoodType.OAK, q);
			case "door" -> q -> new DoorBlock(wood ? BlockSetType.OAK : BlockSetType.COPPER, q);
			case "trapdoor" -> q -> new TrapDoorBlock(wood ? BlockSetType.OAK : BlockSetType.COPPER, q);
			case "glass" -> TransparentBlock::new;
			case "pane" -> IronBarsBlock::new;
			// Leaves with a colour of their own shed that colour; the others take the foliage colour of the biome.
			case "leaves" -> q -> e.tint != null ? new TintedParticleLeavesBlock(0.012F, q)
					: new UntintedParticleLeavesBlock(0.012F, ColorParticleOption.create(ParticleTypes.TINTED_LEAVES, 0xFF000000 | e.rgb), q);
			case "branch" -> q -> new ConnectedBlock(e.radius, true, q);
			case "pipe" -> q -> new ConnectedBlock(e.radius, false, q);
			case "roof" -> RoofBlock::new;
			case "ridge" -> AxisBlock.Ridge::new;
			case "ladder" -> LadderBlock::new;
			case "flat" -> q -> new LayerBlock(shape, e.on.equals("water"), q);
			case "flat_facing" -> q -> new LayerBlock.Facing(shape, q);
			case "plant", "shrub" -> q -> new PlantBlock(shape, PlantBlock.Soil.of(e.soil), e.prickly, q);
			case "sapling" -> q -> new PlantBlock.Sapling(shape, e.tree, q.randomTicks());
			case "tall_plant" -> q -> new PlantBlock.Tall(PlantBlock.Soil.of(e.soil), q);
			case "reed" -> PlantBlock.Reed::new;
			case "hanging" -> q -> new HangingBlock(shape, Direction.UP, q);
			case "cactus" -> q -> new HangingBlock(shape, Direction.DOWN, q);
			case "vine" -> HangingBlock.Climber::new;
			case "puddle" -> q -> new PuddleBlock(shape, q.randomTicks());
			case "wall" -> q -> new MountedBlock(shape, q);
			case "container", "wall_container" -> q -> new StorageBlock(shape, q);
			case "lamp", "ceiling_lamp" -> q -> new LampBlock.Standing(shape, q);
			case "wall_lamp" -> q -> new LampBlock.Wall(shape, q);
			default -> throw new IllegalStateException("Unknown block kind " + e.kind);
		};
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, Hearthwild.id(e.id));
		Block b = Registry.register(BuiltInRegistries.BLOCK, key, f.apply(p.setId(key)));
		ResourceKey<Item> item = ResourceKey.create(Registries.ITEM, Hearthwild.id(e.id));
		Registry.register(BuiltInRegistries.ITEM, item, new BlockItem(b, new Item.Properties().setId(item).useBlockDescriptionPrefix()));
		return b;
	}

	private static BlockBehaviour.Properties properties(CatalogEntry e) {
		BlockBehaviour.Properties p = BlockBehaviour.Properties.of().mapColor(mapColor(e.rgb));
		switch (e.mat) {
			case "stone" -> p.strength(1.5F, 6).sound(SoundType.STONE).requiresCorrectToolForDrops();
			case "brick" -> p.strength(2, 6).sound(SoundType.MUD_BRICKS).requiresCorrectToolForDrops();
			case "metal" -> p.strength(2.5F, 6).sound(METAL);
			case "ceramic" -> p.strength(1.2F, 4).sound(SoundType.CALCITE);
			case "plaster" -> p.strength(1, 2).sound(SoundType.TUFF);
			case "wood" -> p.strength(1.6F, 3).sound(SoundType.WOOD).ignitedByLava();
			case "soil" -> p.strength(0.6F).sound(e.id.contains("path") ? SoundType.GRAVEL : e.id.contains("floor") || e.id.contains("moss") ? SoundType.ROOTED_DIRT : SoundType.GRASS);
			case "gravel" -> p.strength(0.6F).sound(SoundType.GRAVEL);
			case "asphalt" -> p.strength(1.4F, 5).sound(SoundType.DEEPSLATE);
			case "thatch" -> p.strength(0.6F).sound(SoundType.GRASS).ignitedByLava();
			case "leaves" -> p.strength(0.2F).sound(e.id.contains("needle") || e.id.contains("cypress") ? SoundType.AZALEA_LEAVES : SoundType.GRASS).ignitedByLava();
			case "cloth" -> p.strength(0.8F).sound(SoundType.WOOL).ignitedByLava();
			case "glass" -> p.strength(0.3F).sound(SoundType.GLASS);
			case "paper" -> p.strength(0.1F).sound(SoundType.CHERRY_LEAVES);
			case "plant" -> p.strength(0).sound(e.kind.equals("vine") ? SoundType.VINE : e.id.startsWith("leaf_litter") ? SoundType.LEAF_LITTER : SoundType.GRASS);
			default -> throw new IllegalStateException("Unknown material " + e.mat);
		}
		switch (e.kind) {
			case "cube", "soil", "pillar", "facing_cube", "stairs", "slab", "stone_wall" -> {
				if (!e.layer.equals("solid")) {
					p.noOcclusion();
				}
			}
			case "leaves" -> p.randomTicks().noOcclusion().isValidSpawn((s, l, q, t) -> false).isSuffocating((s, l, q) -> false).isViewBlocking((s, l, q) -> false).isRedstoneConductor((s, l, q) -> false).pushReaction(PushReaction.DESTROY);
			case "glass" -> p.noOcclusion().isValidSpawn((s, l, q, t) -> false).isSuffocating((s, l, q) -> false).isViewBlocking((s, l, q) -> false).isRedstoneConductor((s, l, q) -> false);
			case "plant", "shrub", "tall_plant", "reed", "sapling", "hanging", "vine", "flat", "flat_facing", "puddle", "frond" -> p.noOcclusion().noCollision().pushReaction(PushReaction.DESTROY);
			case "wall" -> {
				p.noOcclusion().pushReaction(PushReaction.DESTROY);
				if (e.mat.equals("paper") || e.mat.equals("plant")) {
					p.noCollision();
				}
			}
			default -> p.noOcclusion();
		}
		if (e.mat.equals("stone") && e.kind.equals("flat")) {
			p.strength(0.4F);
		}
		if (e.replaceable || e.kind.equals("puddle")) {
			p.replaceable();
		}
		if (e.prickly && !e.kind.equals("plant")) {
			p.speedFactor(0.8F);
		}
		if (e.light > 0) {
			int light = e.light;
			p.lightLevel(e.kind.endsWith("lamp") ? s -> s.getValue(LampBlock.LIT) ? light : 0 : s -> light);
		}
		return p;
	}

	private static void behaviour(CatalogEntry e, Block b) {
		switch (e.mat) {
			case "wood" -> FlammableBlockRegistry.getDefaultInstance().add(b, 5, 12);
			case "leaves" -> {
				FlammableBlockRegistry.getDefaultInstance().add(b, 30, 60);
				CompostingChanceRegistry.INSTANCE.add(b, 0.3F);
			}
			case "plant" -> {
				FlammableBlockRegistry.getDefaultInstance().add(b, 50, 90);
				CompostingChanceRegistry.INSTANCE.add(b, 0.4F);
			}
			case "thatch", "cloth" -> FlammableBlockRegistry.getDefaultInstance().add(b, 40, 40);
			default -> { }
		}
	}

	/** Nearest vanilla map colour to a texture's average. */
	private static MapColor mapColor(int rgb) {
		if (rgb < 0) {
			return MapColor.NONE;
		}
		MapColor best = MapColor.STONE;
		int bestD = Integer.MAX_VALUE;
		for (int i = 1; i < 62; i++) {
			MapColor c = MapColor.byId(i);
			if (c == MapColor.NONE || c == MapColor.WATER || c == MapColor.FIRE) {
				continue;
			}
			// Maps show colours at 86% on level ground.
			int dr = (rgb >> 16 & 255) - (c.col >> 16 & 255) * 220 / 255, dg = (rgb >> 8 & 255) - (c.col >> 8 & 255) * 220 / 255, db = (rgb & 255) - (c.col & 255) * 220 / 255;
			int d = 3 * dr * dr + 4 * dg * dg + 2 * db * db;
			if (d < bestD) {
				bestD = d;
				best = c;
			}
		}
		return best;
	}
}
