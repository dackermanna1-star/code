package dev.arcadecraft.block;

import com.mojang.serialization.MapCodec;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.registry.ModBlockEntities;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public final class BasketballBlock extends MachineBlock {
	public static final MapCodec<BasketballBlock> CODEC = simpleCodec(BasketballBlock::new);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, 8);
	private static final MachineLayout LAYOUT = new MachineLayout(1, 3, 3,
			new double[] {0, 0, 0, 16, 14, 48},
			new double[] {0, 14, 0, 1.3, 48, 48},
			new double[] {14.7, 14, 0, 16, 48, 48},
			new double[] {0, 14, 0, 16, 48, 4});

	public BasketballBlock(BlockBehaviour.Properties properties) {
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
		return ModBlockEntities.BASKETBALL;
	}
}
