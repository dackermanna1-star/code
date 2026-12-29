package dev.umbralight.item;

import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.block.Blocks;

/** Trickle charging at a block of redstone. */
final class Recharging {
	private static final int CHARGE_PER_USE = Charge.CAPACITY / 20;
	private static final int COOLDOWN_TICKS = 10;

	private Recharging() {
	}

	static InteractionResult useOnBlock(UseOnContext context) {
		ItemStack stack = context.getItemInHand();
		Player player = context.getPlayer();
		BlockPos pos = context.getClickedPos();
		if (player == null || !context.getLevel().getBlockState(pos).is(Blocks.REDSTONE_BLOCK) || Charge.get(stack) >= Charge.CAPACITY) {
			return InteractionResult.PASS;
		}
		if (context.getLevel() instanceof ServerLevel level) {
			Charge.set(stack, Charge.get(stack) + CHARGE_PER_USE);
			player.getCooldowns().addCooldown(stack, COOLDOWN_TICKS);
			var at = context.getClickLocation();
			level.sendParticles(DustParticleOptions.REDSTONE, at.x, at.y, at.z, 4, 0.08, 0.08, 0.08, 0.0);
			level.playSound(null, pos, SoundEvents.REDSTONE_TORCH_BURNOUT, SoundSource.PLAYERS, 0.12F, 1.7F + Charge.fraction(stack) * 0.3F);
		}
		return InteractionResult.SUCCESS;
	}
}
