package dev.fullstop.item;

import dev.fullstop.entity.RunOnEntity;
import java.util.function.Consumer;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.Difficulty;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.level.Level;

public class UnfinishedSentenceItem extends Item {
	public UnfinishedSentenceItem(Properties props) {
		super(props);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (level instanceof ServerLevel server) {
			if (level.getDifficulty() == Difficulty.PEACEFUL) {
				player.displayClientMessage(Component.translatable("item.fullstop.unfinished_sentence.peaceful"), true);
				return InteractionResult.FAIL;
			}
			RunOnEntity.summon(server, player.position().add(player.getLookAngle().horizontal().normalize().scale(18)));
			ItemStack stack = player.getItemInHand(hand);
			player.getCooldowns().addCooldown(stack, 60);
			stack.consume(1, player);
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	@SuppressWarnings("deprecation")
	public void appendHoverText(ItemStack stack, TooltipContext ctx, TooltipDisplay display, Consumer<Component> out, TooltipFlag flag) {
		out.accept(Component.translatable("item.fullstop.unfinished_sentence.tip").withStyle(ChatFormatting.GRAY));
	}
}
