package dev.arcadecraft.block;

import com.mojang.serialization.MapCodec;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.registry.ModBlockEntities;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public final class ArcadeCabinetBlock extends MachineBlock {
	public static final MapCodec<ArcadeCabinetBlock> CODEC = simpleCodec(ArcadeCabinetBlock::new);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, 1);
	private static final MachineLayout LAYOUT = new MachineLayout(1, 2, 1,
			new double[] {0, 0, 0, 16, 11, 14.8},
			new double[] {0, 11, 0, 16, 14.6, 16},
			new double[] {0, 14.6, 0, 16, 26, 13},
			new double[] {0, 26, 0, 16, 32, 14.6});

	public ArcadeCabinetBlock(BlockBehaviour.Properties properties) {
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
		return ModBlockEntities.CABINET;
	}
}
