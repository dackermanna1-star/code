package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.ArcadeCabinetBlock;
import dev.arcadecraft.block.BasketballBlock;
import dev.arcadecraft.block.ClawMachineBlock;
import dev.arcadecraft.block.PropBlock;
import dev.arcadecraft.block.TicketRedemptionBlock;
import dev.arcadecraft.block.WhackAMoleBlock;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import net.minecraft.ChatFormatting;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.component.ItemLore;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;

public final class ModBlocks {
	/** Everything with a block item, in creative tab order. */
	public static final List<Block> MACHINES = new ArrayList<>();
	public static final List<Block> PROPS = new ArrayList<>();

	public static final Block ARCADE_CABINET = machine("arcade_cabinet", ArcadeCabinetBlock::new, MapColor.COLOR_PURPLE, 9);
	public static final Block CLAW_MACHINE = machine("claw_machine", ClawMachineBlock::new, MapColor.COLOR_PINK, 11);
	public static final Block WHACK_A_MOLE = machine("whack_a_mole", WhackAMoleBlock::new, MapColor.COLOR_ORANGE, 9);
	public static final Block BASKETBALL_ARCADE = machine("basketball_arcade", BasketballBlock::new, MapColor.COLOR_ORANGE, 7);
	public static final Block TICKET_REDEMPTION = machine("ticket_redemption", TicketRedemptionBlock::new, MapColor.COLOR_CYAN, 11);

	public static final Block CREEPER_PLUSH = plush("creeper_plush", MapColor.COLOR_GREEN, Rarity.COMMON);
	public static final Block PIG_PLUSH = plush("pig_plush", MapColor.COLOR_PINK, Rarity.COMMON);
	public static final Block SLIME_PLUSH = plush("slime_plush", MapColor.COLOR_LIGHT_GREEN, Rarity.COMMON);
	public static final Block BEE_PLUSH = plush("bee_plush", MapColor.COLOR_YELLOW, Rarity.COMMON);
	public static final Block FOX_PLUSH = plush("fox_plush", MapColor.COLOR_ORANGE, Rarity.COMMON);
	public static final Block PANDA_PLUSH = plush("panda_plush", MapColor.SNOW, Rarity.COMMON);
	public static final Block AXOLOTL_PLUSH = plush("axolotl_plush", MapColor.COLOR_PINK, Rarity.UNCOMMON);
	public static final Block ENDERMAN_PLUSH = plush("enderman_plush", MapColor.COLOR_BLACK, Rarity.UNCOMMON);
	public static final Block GOLDEN_CREEPER_PLUSH = plush("golden_creeper_plush", MapColor.GOLD, Rarity.EPIC);
	public static final Block ARCADE_TROPHY = prop("arcade_trophy", properties -> new PropBlock(properties, PropBlock.Kind.TROPHY),
			BlockBehaviour.Properties.of().mapColor(MapColor.GOLD).strength(1.0F).sound(SoundType.METAL), Rarity.RARE);

	private ModBlocks() {
	}

	private static Block machine(String name, Function<BlockBehaviour.Properties, Block> factory, MapColor color, int light) {
		Block block = register(name, factory, BlockBehaviour.Properties.of()
				.mapColor(color)
				.strength(2.5F, 6.0F)
				.sound(SoundType.METAL)
				.lightLevel(state -> light)
				.noOcclusion()
				.isValidSpawn((state, level, pos, type) -> false)
				.isRedstoneConductor((state, level, pos) -> false)
				.isSuffocating((state, level, pos) -> false)
				.isViewBlocking((state, level, pos) -> false)
				.pushReaction(PushReaction.BLOCK), new Item.Properties().stacksTo(16)
				.component(DataComponents.LORE, new ItemLore(List.of(
						Component.translatable("tooltip.arcadecraft." + name).withStyle(style -> style.withItalic(false).withColor(ChatFormatting.GRAY)),
						Component.translatable("tooltip.arcadecraft.operator").withStyle(style -> style.withItalic(false).withColor(ChatFormatting.DARK_GRAY))))));
		MACHINES.add(block);
		return block;
	}

	private static Block plush(String name, MapColor color, Rarity rarity) {
		return prop(name, properties -> new PropBlock(properties, PropBlock.Kind.PLUSH),
				BlockBehaviour.Properties.of().mapColor(color).strength(0.4F).sound(SoundType.WOOL).ignitedByLava(), rarity);
	}

	private static Block prop(String name, Function<BlockBehaviour.Properties, Block> factory, BlockBehaviour.Properties properties, Rarity rarity) {
		Block block = register(name, factory, properties.noOcclusion().pushReaction(PushReaction.DESTROY), new Item.Properties().rarity(rarity));
		PROPS.add(block);
		return block;
	}

	private static Block register(String name, Function<BlockBehaviour.Properties, Block> factory, BlockBehaviour.Properties properties, Item.Properties itemProperties) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, ArcadeCraft.id(name));
		Block block = Registry.register(BuiltInRegistries.BLOCK, key, factory.apply(properties.setId(key)));
		ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, ArcadeCraft.id(name));
		Registry.register(BuiltInRegistries.ITEM, itemKey, new BlockItem(block, itemProperties.setId(itemKey).useBlockDescriptionPrefix()));
		return block;
	}

	/** Loads the class, which registers every block. */
	public static void register() {
	}
}
