package dev.upheaval.registry;

import dev.upheaval.Upheaval;
import java.util.EnumMap;
import java.util.Map;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;

public final class UpheavalBlocks {
    public static final Map<RubbleBlock.Kind, RubbleBlock> RUBBLE = new EnumMap<>(RubbleBlock.Kind.class);

    private UpheavalBlocks() {
    }

    public static void register() {
        for (RubbleBlock.Kind kind : RubbleBlock.Kind.values()) {
            String name = kind.getSerializedName() + "_rubble";
            ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, Upheaval.id(name));
            MapColor colour = switch (kind) {
                case STONE, MASONRY -> MapColor.STONE;
                case DEEPSLATE -> MapColor.DEEPSLATE;
                case SOIL -> MapColor.DIRT;
                case SAND -> MapColor.SAND;
                case TIMBER -> MapColor.WOOD;
            };
            RubbleBlock block = new RubbleBlock(kind, BlockBehaviour.Properties.of().setId(key).mapColor(colour).strength(0.5f).sound(kind.sound)
                .noOcclusion().pushReaction(PushReaction.DESTROY));
            Registry.register(BuiltInRegistries.BLOCK, key, block);
            ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, Upheaval.id(name));
            Registry.register(BuiltInRegistries.ITEM, itemKey, new BlockItem(block, new Item.Properties().setId(itemKey).useBlockDescriptionPrefix()));
            RUBBLE.put(kind, block);
        }
        ItemGroupEvents.modifyEntriesEvent(CreativeModeTabs.NATURAL_BLOCKS).register(entries -> RUBBLE.values().forEach(entries::accept));
    }
}
