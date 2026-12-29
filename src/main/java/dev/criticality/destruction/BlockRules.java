package dev.criticality.destruction;

import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModTags;
import it.unimi.dsi.fastutil.objects.Reference2FloatOpenHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/**
 * How single blocks respond to pressure and heat. Strengths are cached per block for the lifetime of one job, because
 * the tag and property lookups behind them would otherwise dominate the cost of a large blast.
 */
final class BlockRules {
	static final float INDESTRUCTIBLE = Float.POSITIVE_INFINITY;
	private final Reference2FloatOpenHashMap<BlockState> strengths = new Reference2FloatOpenHashMap<>();

	BlockRules() {
		strengths.defaultReturnValue(-1.0F);
	}

	/** Overpressure at which the block fails, on the scale of {@code ShockFront.overpressure}. */
	float strength(BlockState state, BlockGetter level, BlockPos pos) {
		float cached = strengths.getFloat(state);
		if (cached < 0.0F) {
			cached = computeStrength(state, level, pos);
			strengths.put(state, cached);
		}
		return cached;
	}

	private static float computeStrength(BlockState state, BlockGetter level, BlockPos pos) {
		if (state.is(ModTags.BLAST_PROOF) || state.getDestroySpeed(level, pos) < 0.0F) {
			return INDESTRUCTIBLE;
		}
		if (state.is(BlockTags.LEAVES)) {
			return 0.075F;
		}
		if (state.getSoundType() == SoundType.GLASS) {
			return 0.095F;
		}
		if (!state.blocksMotion()) {
			return 0.085F;
		}
		float resistance = Math.max(state.getBlock().getExplosionResistance(), 0.0F);
		float strength = 0.14F + 0.155F * (float) Math.pow(resistance, 0.85);
		// Trees bend and break, they do not shatter like boards.
		return state.is(BlockTags.LOGS) ? strength * 1.25F : strength;
	}

	/** What intense heat turns a structure block into, or null if it stays as it is. */
	static @Nullable BlockState charred(BlockState state) {
		if (state.is(BlockTags.LOGS_THAT_BURN)) {
			BlockState charred = ModBlocks.CHARRED_LOG.defaultBlockState();
			return state.hasProperty(RotatedPillarBlock.AXIS) ? charred.setValue(RotatedPillarBlock.AXIS, state.getValue(RotatedPillarBlock.AXIS)) : charred;
		}
		if (state.is(BlockTags.PLANKS) && state.ignitedByLava()) {
			return ModBlocks.CHARRED_PLANKS.defaultBlockState();
		}
		return null;
	}
}
