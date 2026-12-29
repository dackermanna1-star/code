package dev.criticality.item;

import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.registry.ModItems;
import dev.criticality.registry.ModSounds;
import java.util.function.Consumer;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;

/** Links to a device when used on it, and arms that device from any distance when used in the air. */
public final class DetonatorItem extends Item {
	private static final int COOLDOWN = 20;

	public DetonatorItem(Properties properties) {
		super(properties);
	}

	@Override
	public InteractionResult useOn(UseOnContext context) {
		Level level = context.getLevel();
		BlockPos pos = context.getClickedPos();
		Player player = context.getPlayer();
		if (player == null || !(level.getBlockState(pos).getBlock() instanceof NuclearDeviceBlock)) {
			return InteractionResult.PASS;
		}
		if (!level.isClientSide()) {
			context.getItemInHand().set(ModItems.LINKED_DEVICE, GlobalPos.of(level.dimension(), pos.immutable()));
			level.playSound(null, player.blockPosition(), ModSounds.DEVICE_ARM, SoundSource.PLAYERS, 0.5F, 1.5F);
			player.displayClientMessage(Component.translatable("message.criticality.linked", pos.getX(), pos.getY(), pos.getZ()).withStyle(ChatFormatting.GREEN), true);
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		ItemStack stack = player.getItemInHand(hand);
		if (!(level instanceof ServerLevel server)) {
			return InteractionResult.SUCCESS;
		}
		server.playSound(null, player.blockPosition(), ModSounds.DETONATOR_CLICK, SoundSource.PLAYERS, 0.9F, 1.0F);
		player.getCooldowns().addCooldown(stack, COOLDOWN);
		GlobalPos link = stack.get(ModItems.LINKED_DEVICE);
		if (link == null) {
			player.displayClientMessage(Component.translatable("message.criticality.not_linked").withStyle(ChatFormatting.YELLOW), true);
			return InteractionResult.FAIL;
		}
		if (!NuclearDeviceBlock.mayIgnite(player)) {
			player.displayClientMessage(Component.translatable("message.criticality.not_allowed").withStyle(ChatFormatting.RED), true);
			return InteractionResult.FAIL;
		}
		ServerLevel target = server.getServer().getLevel(link.dimension());
		// Reading the block loads its chunk, which is what makes long range detonation work.
		if (target == null || !NuclearDeviceBlock.arm(target, link.pos(), player)) {
			player.displayClientMessage(Component.translatable("message.criticality.no_device").withStyle(ChatFormatting.RED), true);
			stack.remove(ModItems.LINKED_DEVICE);
			return InteractionResult.FAIL;
		}
		player.displayClientMessage(Component.translatable("message.criticality.armed").withStyle(ChatFormatting.RED), true);
		stack.remove(ModItems.LINKED_DEVICE);
		return InteractionResult.SUCCESS;
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		GlobalPos link = stack.get(ModItems.LINKED_DEVICE);
		if (link != null) {
			lines.accept(Component.translatable("tooltip.criticality.linked", link.pos().getX(), link.pos().getY(), link.pos().getZ()).withStyle(ChatFormatting.GREEN));
		} else {
			lines.accept(Component.translatable("tooltip.criticality.detonator").withStyle(ChatFormatting.GRAY));
		}
	}
}
