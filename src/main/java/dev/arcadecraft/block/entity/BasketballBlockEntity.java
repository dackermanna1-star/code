package dev.arcadecraft.block.entity;

import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.HoopsSim;
import dev.arcadecraft.sim.PrizePit;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;

public final class BasketballBlockEntity extends GameMachineBlockEntity {
	public static final String ID = "basketball_arcade";

	public BasketballBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.BASKETBALL, pos, state);
	}

	public static String board(Difficulty difficulty) {
		return ID + "/" + difficulty.id();
	}

	@Override
	public String gameId(int option) {
		return ID;
	}

	@Override
	public String boardId(int option, Difficulty difficulty) {
		return board(difficulty);
	}

	@Override
	public int optionCount() {
		return 1;
	}

	@Override
	public ArcadeSim createSim(long seed, int option, Difficulty difficulty, List<PrizePit.Prize> prizes) {
		return new HoopsSim(difficulty);
	}

	@Override
	public double[] ticketSlot() {
		return new double[] {13.3, 6.4, 47.95};
	}
}
