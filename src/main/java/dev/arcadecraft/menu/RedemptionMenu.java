package dev.arcadecraft.menu;

import dev.arcadecraft.block.entity.RedemptionBlockEntity;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.config.PrizeOffer;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.network.ArcadeNetworking;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.registry.ModMenus;
import java.util.List;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.Container;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;

/** Prize counter menu. Tickets put in the slot are swallowed straight into the player's account. */
public final class RedemptionMenu extends AbstractContainerMenu {
	public static final int TICKET_X = 196;
	public static final int TICKET_Y = 88;
	public static final int INVENTORY_X = 37;
	public static final int INVENTORY_Y = 140;

	private final @Nullable RedemptionBlockEntity machine;
	private final Player player;
	private final List<PrizeOffer> offers;
	private final SimpleContainer intake = new SimpleContainer(1);
	private int balance;

	/** Offers are captured when the menu opens so a config reload cannot swap a prize mid-purchase. */
	public record OpenData(int balance, List<PrizeOffer> offers) {
		public static final StreamCodec<RegistryFriendlyByteBuf, OpenData> STREAM_CODEC = StreamCodec.composite(
				ByteBufCodecs.VAR_INT, OpenData::balance, PrizeOffer.LIST_CODEC, OpenData::offers, OpenData::new);
	}

	public RedemptionMenu(int containerId, Inventory inventory, OpenData open) {
		this(containerId, inventory, null, open);
	}

	private RedemptionMenu(int containerId, Inventory inventory, @Nullable RedemptionBlockEntity machine, OpenData open) {
		super(ModMenus.REDEMPTION, containerId);
		this.machine = machine;
		this.player = inventory.player;
		this.offers = open.offers();
		this.balance = open.balance();
		addSlot(new Slot(intake, 0, TICKET_X, TICKET_Y) {
			@Override
			public boolean mayPlace(ItemStack stack) {
				return stack.is(ModItems.ARCADE_TICKET);
			}

			@Override
			public void setChanged() {
				super.setChanged();
				swallowTickets();
			}
		});
		addStandardInventorySlots(inventory, INVENTORY_X, INVENTORY_Y);
	}

	public static void open(ServerPlayer player, RedemptionBlockEntity machine) {
		OpenData open = new OpenData(ArcadeSavedData.get(player.level().getServer()).balance(player.getUUID()), ArcadeConfig.get().prizeOffers());
		player.openMenu(new ExtendedScreenHandlerFactory<OpenData>() {
			@Override
			public OpenData getScreenOpeningData(ServerPlayer opener) {
				return open;
			}

			@Override
			public Component getDisplayName() {
				return Component.translatable("container.arcadecraft.redemption");
			}

			@Override
			public AbstractContainerMenu createMenu(int containerId, Inventory inventory, Player opener) {
				return new RedemptionMenu(containerId, inventory, machine, open);
			}
		});
	}

	private void swallowTickets() {
		ItemStack tickets = intake.getItem(0);
		if (machine == null || tickets.isEmpty() || !(player instanceof ServerPlayer serverPlayer)) {
			return;
		}
		int amount = tickets.getCount();
		intake.removeItemNoUpdate(0);
		setBalance(machine.deposit(serverPlayer, amount));
		ArcadeNetworking.send(serverPlayer, new Payloads.TicketBalance(balance));
	}

	/** Buys an offer. All checks happen on the server against the captured offer list. */
	public void redeem(ServerPlayer buyer, int index) {
		if (machine == null || index < 0 || index >= offers.size()) {
			return;
		}
		PrizeOffer offer = offers.get(index);
		ArcadeSavedData data = ArcadeSavedData.get(buyer.level().getServer());
		if (data.withdraw(buyer.getUUID(), offer.cost())) {
			machine.dispense(buyer, offer.prize().copy());
		}
		setBalance(data.balance(buyer.getUUID()));
		ArcadeNetworking.send(buyer, new Payloads.TicketBalance(balance));
	}

	public List<PrizeOffer> offers() {
		return offers;
	}

	public int balance() {
		return balance;
	}

	public void setBalance(int balance) {
		this.balance = balance;
	}

	@Override
	public ItemStack quickMoveStack(Player mover, int index) {
		Slot slot = slots.get(index);
		if (index == 0 || !slot.getItem().is(ModItems.ARCADE_TICKET)) {
			return ItemStack.EMPTY;
		}
		ItemStack stack = slot.getItem();
		ItemStack original = stack.copy();
		slot.setByPlayer(ItemStack.EMPTY);
		slots.getFirst().setByPlayer(stack);
		return original;
	}

	@Override
	public boolean stillValid(Player viewer) {
		return machine == null || Container.stillValidBlockEntity(machine, viewer);
	}

	@Override
	public void removed(Player viewer) {
		super.removed(viewer);
		clearContainer(viewer, intake);
	}
}
