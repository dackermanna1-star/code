package dev.criticality.registry;

import dev.criticality.Criticality;
import dev.criticality.block.AshLayerBlock;
import dev.criticality.block.DeviceBody;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.block.NuclearDeviceBlockEntity;
import dev.criticality.block.SmolderingRubbleBlock;
import dev.criticality.profile.DetonationProfile;
import java.util.List;
import java.util.function.Function;
import net.fabricmc.fabric.api.object.builder.v1.block.entity.FabricBlockEntityTypeBuilder;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour.Properties;
import net.minecraft.world.level.block.state.properties.NoteBlockInstrument;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;

public final class ModBlocks {
	public static final NuclearDeviceBlock LITTLE_BOY = device("little_boy", DeviceBody.LITTLE_BOY, ModRegistries.LITTLE_BOY);
	public static final NuclearDeviceBlock FAT_MAN = device("fat_man", DeviceBody.FAT_MAN, ModRegistries.FAT_MAN);
	public static final NuclearDeviceBlock TSAR_BOMBA = device("tsar_bomba", DeviceBody.TSAR_BOMBA, ModRegistries.TSAR_BOMBA);
	public static final NuclearDeviceBlock TRINITY = device("trinity", DeviceBody.TRINITY, ModRegistries.TRINITY);
	public static final NuclearDeviceBlock CASTLE_BRAVO = device("castle_bravo", DeviceBody.CASTLE_BRAVO, ModRegistries.CASTLE_BRAVO);
	public static final NuclearDeviceBlock DAVY_CROCKETT = device("davy_crockett", DeviceBody.DAVY_CROCKETT, ModRegistries.DAVY_CROCKETT);
	/** Takes any profile, including ones added by data packs. */
	public static final NuclearDeviceBlock EXPERIMENTAL = device("experimental_device", DeviceBody.EXPERIMENTAL, ModRegistries.LITTLE_BOY);
	public static final List<NuclearDeviceBlock> DEVICES = List.of(LITTLE_BOY, FAT_MAN, TSAR_BOMBA, TRINITY, CASTLE_BRAVO, DAVY_CROCKETT, EXPERIMENTAL);

	public static final Block SCORCHED_EARTH = register("scorched_earth", Block::new,
			Properties.of().mapColor(MapColor.TERRACOTTA_BLACK).strength(0.6F).sound(SoundType.GRAVEL));
	public static final Block SCORCHED_STONE = register("scorched_stone", Block::new,
			Properties.of().mapColor(MapColor.COLOR_BLACK).instrument(NoteBlockInstrument.BASEDRUM).requiresCorrectToolForDrops().strength(1.5F, 6.0F).sound(SoundType.BASALT));
	public static final Block RUBBLE = register("rubble", Block::new,
			Properties.of().mapColor(MapColor.COLOR_GRAY).strength(0.9F).sound(SoundType.TUFF));
	public static final Block SMOLDERING_RUBBLE = register("smoldering_rubble", SmolderingRubbleBlock::new,
			Properties.of().mapColor(MapColor.NETHER).strength(0.9F).sound(SoundType.TUFF).lightLevel(s -> 6).randomTicks().emissiveRendering((s, l, p) -> true));
	public static final Block TRINITITE = register("trinitite", Block::new,
			Properties.of().mapColor(MapColor.COLOR_LIGHT_GREEN).strength(0.8F, 1.0F).sound(SoundType.GLASS).lightLevel(s -> 2));
	public static final Block CHARRED_LOG = register("charred_log", RotatedPillarBlock::new,
			Properties.of().mapColor(MapColor.COLOR_BLACK).instrument(NoteBlockInstrument.BASS).strength(1.2F).sound(SoundType.WOOD));
	public static final Block CHARRED_PLANKS = register("charred_planks", Block::new,
			Properties.of().mapColor(MapColor.COLOR_BLACK).instrument(NoteBlockInstrument.BASS).strength(1.2F, 1.5F).sound(SoundType.WOOD));
	public static final Block ASH_LAYER = register("ash", AshLayerBlock::new,
			Properties.of().mapColor(MapColor.COLOR_LIGHT_GRAY).replaceable().forceSolidOff().randomTicks().strength(0.1F).sound(SoundType.SAND).pushReaction(PushReaction.DESTROY));

	public static final BlockEntityType<NuclearDeviceBlockEntity> DEVICE_BLOCK_ENTITY = Registry.register(BuiltInRegistries.BLOCK_ENTITY_TYPE,
			Criticality.id("nuclear_device"), FabricBlockEntityTypeBuilder.create(NuclearDeviceBlockEntity::new, DEVICES.toArray(Block[]::new)).build());

	private ModBlocks() {
	}

	private static NuclearDeviceBlock device(String name, DeviceBody body, ResourceKey<DetonationProfile> profile) {
		return register(name, p -> new NuclearDeviceBlock(p, body, profile), Properties.of().mapColor(MapColor.METAL)
				.strength(3.0F, 8.0F).sound(SoundType.NETHERITE_BLOCK).noOcclusion().dynamicShape().pushReaction(PushReaction.BLOCK));
	}

	private static <T extends Block> T register(String name, Function<Properties, T> factory, Properties properties) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, Criticality.id(name));
		return Registry.register(BuiltInRegistries.BLOCK, key, factory.apply(properties.setId(key)));
	}

	public static void init() {
		// Loading the class registers everything.
	}
}
