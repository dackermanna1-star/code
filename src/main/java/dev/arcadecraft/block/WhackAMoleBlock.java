package dev.arcadecraft.block;

import com.mojang.serialization.MapCodec;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.registry.ModBlockEntities;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public final class WhackAMoleBlock extends MachineBlock {
	public static final MapCodec<WhackAMoleBlock> CODEC = simpleCodec(WhackAMoleBlock::new);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, 3);
	private static final MachineLayout LAYOUT = new MachineLayout(2, 2, 1,
			new double[] {0, 0, 0.5, 32, 14.5, 16},
			new double[] {0, 14.5, 0.5, 32, 32, 5});

	public WhackAMoleBlock(BlockBehaviour.Properties properties) {
		super(properties, LAYOUT);
	}

	@Override
	protected MapCodec<? extends BaseEntityBlock> codec() {
		return CODEC;
	}

	@Override
	protected IntegerProperty partProperty() {
		return PART;
	}

	@Override
	protected BlockEntityType<? extends MachineBlockEntity> blockEntityType() {
		return ModBlockEntities.WHACK_A_MOLE;
	}
}
