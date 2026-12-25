package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.RedemptionBlockEntity;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import net.fabricmc.fabric.api.object.builder.v1.block.entity.FabricBlockEntityTypeBuilder;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityType;

public final class ModBlockEntities {
	public static final BlockEntityType<CabinetBlockEntity> CABINET = create("arcade_cabinet", CabinetBlockEntity::new, ModBlocks.ARCADE_CABINET);
	public static final BlockEntityType<ClawMachineBlockEntity> CLAW_MACHINE = create("claw_machine", ClawMachineBlockEntity::new, ModBlocks.CLAW_MACHINE);
	public static final BlockEntityType<WhackBlockEntity> WHACK_A_MOLE = create("whack_a_mole", WhackBlockEntity::new, ModBlocks.WHACK_A_MOLE);
	public static final BlockEntityType<BasketballBlockEntity> BASKETBALL = create("basketball_arcade", BasketballBlockEntity::new, ModBlocks.BASKETBALL_ARCADE);
	public static final BlockEntityType<RedemptionBlockEntity> REDEMPTION = create("ticket_redemption", RedemptionBlockEntity::new, ModBlocks.TICKET_REDEMPTION);

	private ModBlockEntities() {
	}

	private static <T extends BlockEntity> BlockEntityType<T> create(String name, FabricBlockEntityTypeBuilder.Factory<T> factory, Block block) {
		return Registry.register(BuiltInRegistries.BLOCK_ENTITY_TYPE, ArcadeCraft.id(name), FabricBlockEntityTypeBuilder.<T>create(factory, block).build());
	}

	/** Loads the class, which registers every block entity type. */
	public static void register() {
	}
}
