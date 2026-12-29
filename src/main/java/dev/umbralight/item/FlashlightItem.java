package dev.umbralight.item;

import java.util.function.Consumer;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Unit;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.SlotAccess;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.ClickAction;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;
import org.jspecify.annotations.Nullable;

import dev.umbralight.config.GameplayConfig;

/**
 * The flashlight. All state lives in data components, so it is synchronised to every player that can see the holder and
 * survives being dropped or stored. The beam itself is drawn by the client.
 */
public final class FlashlightItem extends Item {
	/** The charge is updated in steps to avoid sending the item to clients every second. */
	private static final int DRAIN_INTERVAL_TICKS = 100;

	public FlashlightItem(Properties properties) {
		super(properties);
	}

	public static boolean isLit(ItemStack stack) {
		return stack.is(UmbraItems.FLASHLIGHT) && stack.has(UmbraItems.LIT) && Charge.get(stack) > 0;
	}

	public static BeamMode mode(ItemStack stack) {
		return stack.getOrDefault(UmbraItems.BEAM_MODE, BeamMode.MEDIUM);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (player instanceof ServerPlayer serverPlayer) {
			if (player.isSecondaryUseActive()) {
				cycleMode(serverPlayer, player.getItemInHand(hand));
			} else {
				toggle(serverPlayer, player.getItemInHand(hand));
			}
		}
		return InteractionResult.CONSUME;
	}

	@Override
	public InteractionResult useOn(UseOnContext context) {
		return Recharging.useOnBlock(context);
	}

	/** Switches the light. An empty flashlight takes the fullest spare battery from the player's inventory first. */
	public static void toggle(ServerPlayer player, ItemStack stack) {
		if (!stack.is(UmbraItems.FLASHLIGHT)) {
			return;
		}
		if (stack.has(UmbraItems.LIT)) {
			stack.remove(UmbraItems.LIT);
			click(player, 0.85F);
			return;
		}
		if (Charge.get(stack) == 0 && !takeSpareBattery(player.getInventory(), stack)) {
			click(player, 0.6F);
			player.displayClientMessage(Component.translatable("message.umbralight.empty").withStyle(ChatFormatting.RED), true);
			return;
		}
		stack.set(UmbraItems.LIT, Unit.INSTANCE);
		click(player, 1.15F);
	}

	public static void cycleMode(ServerPlayer player, ItemStack stack) {
		if (!stack.is(UmbraItems.FLASHLIGHT)) {
			return;
		}
		BeamMode next = mode(stack).next();
		stack.set(UmbraItems.BEAM_MODE, next);
		click(player, 1.4F);
		player.displayClientMessage(Component.translatable("message.umbralight.mode", modeName(next)), true);
	}

	public static Component modeName(BeamMode mode) {
		return Component.translatable("mode.umbralight." + mode.getSerializedName());
	}

	private static void click(ServerPlayer player, float pitch) {
		player.level().playSound(null, player.getX(), player.getEyeY(), player.getZ(), SoundEvents.LEVER_CLICK, SoundSource.PLAYERS, 0.25F, pitch + 0.6F);
	}

	private static boolean takeSpareBattery(Inventory inventory, ItemStack flashlight) {
		ItemStack best = ItemStack.EMPTY;
		for (int slot = 0; slot < inventory.getContainerSize(); slot++) {
			ItemStack candidate = inventory.getItem(slot);
			if (candidate.is(UmbraItems.BATTERY) && Charge.get(candidate) > Charge.get(best)) {
				best = candidate;
			}
		}
		if (best.isEmpty()) {
			return false;
		}
		swapCharge(flashlight, best);
		return true;
	}

	private static void swapCharge(ItemStack flashlight, ItemStack battery) {
		int spare = Charge.get(battery);
		Charge.set(battery, Charge.get(flashlight));
		Charge.set(flashlight, spare);
	}

	@Override
	public boolean overrideOtherStackedOnMe(ItemStack stack, ItemStack carried, Slot slot, ClickAction action, Player player, SlotAccess access) {
		if (action != ClickAction.SECONDARY || !carried.is(UmbraItems.BATTERY) || !slot.allowModification(player)) {
			return false;
		}
		swapCharge(stack, carried);
		player.playSound(SoundEvents.ITEM_FRAME_ADD_ITEM, 0.5F, 1.6F);
		return true;
	}

	@Override
	public void inventoryTick(ItemStack stack, ServerLevel level, Entity entity, @Nullable EquipmentSlot slot) {
		boolean inHand = slot == EquipmentSlot.MAINHAND || slot == EquipmentSlot.OFFHAND;
		if (!inHand || !stack.has(UmbraItems.LIT) || entity.tickCount % DRAIN_INTERVAL_TICKS != 0) {
			return;
		}
		GameplayConfig config = GameplayConfig.get();
		if (!config.batteryDrain || entity instanceof Player player && player.hasInfiniteMaterials()) {
			return;
		}
		double used = mode(stack).drainPerSecond() * (DRAIN_INTERVAL_TICKS / 20.0) / config.batteryLife;
		// Fractions of a unit are charged with matching probability, so very long battery lives still work.
		int units = (int) used + (level.getRandom().nextDouble() < used - (int) used ? 1 : 0);
		Charge.set(stack, Charge.get(stack) - units);
		if (Charge.get(stack) == 0) {
			stack.remove(UmbraItems.LIT);
			if (entity instanceof ServerPlayer player) {
				click(player, 0.6F);
				player.displayClientMessage(Component.translatable("message.umbralight.empty").withStyle(ChatFormatting.RED), true);
			}
		}
	}

	/** Without this the item would dip out of view each time its charge changes. */
	@Override
	public boolean allowComponentsUpdateAnimation(Player player, InteractionHand hand, ItemStack oldStack, ItemStack newStack) {
		return false;
	}

	@Override
	public boolean allowContinuingBlockBreaking(Player player, ItemStack oldStack, ItemStack newStack) {
		return true;
	}

	@Override
	public boolean isBarVisible(ItemStack stack) {
		return Charge.get(stack) < Charge.CAPACITY;
	}

	@Override
	public int getBarWidth(ItemStack stack) {
		return Charge.barWidth(stack);
	}

	@Override
	public int getBarColor(ItemStack stack) {
		return Charge.barColor(stack);
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		lines.accept(Component.translatable("item.umbralight.charge", Charge.percent(stack)).withStyle(ChatFormatting.GRAY));
		lines.accept(Component.translatable("item.umbralight.flashlight.mode", modeName(mode(stack))).withStyle(ChatFormatting.GRAY));
		lines.accept(Component.translatable("item.umbralight.flashlight.hint").withStyle(ChatFormatting.DARK_GRAY));
	}
}
