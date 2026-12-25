package dev.arcadecraft.block;

import com.mojang.serialization.MapCodec;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.registry.ModBlockEntities;
import net.minecraft.world.level.block.BaseEntityBlock;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public final class TicketRedemptionBlock extends MachineBlock {
	public static final MapCodec<TicketRedemptionBlock> CODEC = simpleCodec(TicketRedemptionBlock::new);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, 3);
	private static final MachineLayout LAYOUT = new MachineLayout(2, 2, 1,
			new double[] {0.5, 0, 0.5, 31.5, 32, 15.4});

	public TicketRedemptionBlock(BlockBehaviour.Properties properties) {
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
		return ModBlockEntities.REDEMPTION;
	}
}
