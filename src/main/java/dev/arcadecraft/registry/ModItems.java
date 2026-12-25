package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.MachineBlock;
import java.util.function.Function;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;

public final class ModItems {
	/** Coin accepted by machines with a price. */
	public static final Item ARCADE_TOKEN = register("arcade_token", CurrencyItem::new);
	/** Paid out by games and exchanged at the redemption machine. */
	public static final Item ARCADE_TICKET = register("arcade_ticket", CurrencyItem::new);
	/** Crafting component shared by all machines. */
	public static final Item ARCADE_CIRCUIT = register("arcade_circuit", Item::new);

	private ModItems() {
	}

	private static Item register(String name, Function<Item.Properties, Item> factory) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, ArcadeCraft.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(new Item.Properties().setId(key)));
	}

	/** Loads the class, which registers every item. */
	public static void register() {
	}

	/** Tickets and tokens do not get in the way of sneaking at a machine: players hold them all the time there. */
	private static final class CurrencyItem extends Item {
		CurrencyItem(Properties properties) {
			super(properties);
		}

		@Override
		public InteractionResult useOn(UseOnContext context) {
			BlockState state = context.getLevel().getBlockState(context.getClickedPos());
			if (context.getPlayer() == null || !(state.getBlock() instanceof MachineBlock)) {
				return super.useOn(context);
			}
			BlockHitResult hit = new BlockHitResult(context.getClickLocation(), context.getClickedFace(), context.getClickedPos(), context.isInside());
			return state.useWithoutItem(context.getLevel(), context.getPlayer(), hit);
		}
	}
}
