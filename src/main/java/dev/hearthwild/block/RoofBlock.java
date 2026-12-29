package dev.hearthwild.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;

/** A true 45 degree roof slope that descends towards {@code facing}. {@code backed} adds the sheathing seen under gable ends. */
public class RoofBlock extends PropBlock {
	public static final BooleanProperty BACKED = BooleanProperty.create("backed");
	private static final double[][] STEPS = {{0, 0, 0, 16, 4, 16}, {0, 4, 4, 16, 8, 16}, {0, 8, 8, 16, 12, 16}, {0, 12, 12, 16, 16, 16}};

	public RoofBlock(Properties properties) {
		super(shape(STEPS), properties);
		registerDefaultState(defaultBlockState().setValue(BACKED, true));
	}

	@Override
	protected MapCodec<? extends HorizontalDirectionalBlock> codec() {
		return simpleCodec(RoofBlock::new);
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		super.createBlockStateDefinition(builder.add(BACKED));
	}
}
