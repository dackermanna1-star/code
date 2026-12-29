package dev.stratus.client.surface;

import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.BambooStalkBlock;
import net.minecraft.world.level.block.DoublePlantBlock;
import net.minecraft.world.level.block.AzaleaBlock;
import net.minecraft.world.level.block.VineBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.material.FluidState;

/**
 * Bakes motion and material information into chunk meshes without growing the vertex format.
 *
 * <p>Vanilla stores the two light values as 16-bit integers of which only the low eight bits are ever used. The high
 * bytes carry a 7-bit block class (block light half) and a 7-bit motion weight (sky light half). The terrain vertex
 * shader separates them again. One instance is used per section compile task, so no synchronisation is needed.
 */
public final class SectionTagger {
	private static final int LIGHT_MASK = 0x00FF00FF;
	/** Tallest run of stacked plant blocks that is resolved; a weight of 127 corresponds to this height. */
	public static final int MAX_REACH = 4;

	private int vertexClass;
	private MotionKind motion = MotionKind.NONE;
	private float anchorY;
	private float fixedWeight;

	private static final MotionKind[] MOTIONS = MotionKind.values();

	public void enterBlock(BlockGetter level, BlockPos pos, BlockState state) {
		int traits = BlockTraits.of(state);
		this.vertexClass = BlockTraits.vertexClass(traits);
		this.motion = MOTIONS[BlockTraits.motion(traits)];
		this.fixedWeight = 1.0F;
		switch (this.motion) {
			case PLANT, AQUATIC -> this.anchorY = SectionPos.sectionRelative(pos.getY()) - this.blocksBelow(level, pos, state);
			case HANGING -> this.anchorY = SectionPos.sectionRelative(pos.getY()) + 1 + this.stacked(level, pos, state, 1);
			case LEAVES -> {
				if (state.getBlock() instanceof VineBlock) {
					this.fixedWeight = 0.3F;
				} else if (state.getBlock() instanceof AzaleaBlock) {
					this.fixedWeight = 0.35F;
				} else if (state.getBlock() instanceof BambooStalkBlock) {
					this.fixedWeight = 0.8F;
				}
			}
			default -> {
			}
		}
	}

	public void enterFluid(FluidState fluid) {
		boolean water = fluid.is(FluidTags.WATER);
		this.motion = water ? MotionKind.WATER_SURFACE : MotionKind.NONE;
		this.vertexClass = this.motion.ordinal() | (water ? SurfaceKind.WATER : SurfaceKind.INERT).ordinal() << 4;
	}

	private int blocksBelow(BlockGetter level, BlockPos pos, BlockState state) {
		if (state.getBlock() instanceof DoublePlantBlock) {
			return state.getValue(DoublePlantBlock.HALF) == DoubleBlockHalf.UPPER ? 1 : 0;
		}

		return this.stacked(level, pos, state, -1);
	}

	/** Number of further blocks of the same motion kind directly adjacent in the given vertical direction. */
	private int stacked(BlockGetter level, BlockPos pos, BlockState state, int direction) {
		int count = 0;
		BlockPos.MutableBlockPos cursor = pos.mutable();
		while (count < MAX_REACH - 1) {
			cursor.move(0, direction, 0);
			BlockState other = level.getBlockState(cursor);
			if (other.isAir() || BlockTraits.motion(BlockTraits.of(other)) != this.motion.ordinal()) {
				break;
			}

			count++;
		}

		return count;
	}

	/** Returns the packed light coordinates with the tag added. */
	public int tag(int light, float y) {
		float weight = switch (this.motion) {
			case NONE -> 0.0F;
			case LEAVES -> this.fixedWeight;
			case PLANT, AQUATIC -> (y - this.anchorY) / MAX_REACH;
			case HANGING -> (this.anchorY - y) / MAX_REACH;
			// The top of a fluid never lies on a block boundary while its bottom always does.
			case WATER_SURFACE -> y - (float) Math.floor(y + 1.0E-3F) > 0.02F ? 1.0F : 0.0F;
		};
		int packedWeight = (int) (Math.min(Math.max(weight, 0.0F), 1.0F) * 127.0F + 0.5F);
		return light & LIGHT_MASK | this.vertexClass << 8 | packedWeight << 24;
	}
}
