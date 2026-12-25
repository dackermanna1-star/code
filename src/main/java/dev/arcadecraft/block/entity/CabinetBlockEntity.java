package dev.arcadecraft.block.entity;

import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;

/** Arcade cabinet. An option number encodes game and mode as {@code game * modes + mode}. */
public final class CabinetBlockEntity extends GameMachineBlockEntity {
	public CabinetBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.CABINET, pos, state);
	}

	public static int option(CabinetGame game, GameMode mode) {
		return game.ordinal() * GameMode.count() + mode.ordinal();
	}

	public static CabinetGame game(int option) {
		return CabinetGame.byIndex(option / GameMode.count());
	}

	public static GameMode mode(int option) {
		return GameMode.byIndex(option % GameMode.count());
	}

	/** Cabinet scores are shared by all difficulties so a title has one table per mode. */
	public static String board(CabinetGame game, GameMode mode) {
		return game.id() + "/" + mode.id();
	}

	@Override
	public String gameId(int option) {
		return game(option).id();
	}

	@Override
	public String boardId(int option, Difficulty difficulty) {
		return board(game(option), mode(option));
	}

	@Override
	public int optionCount() {
		return CabinetGame.count() * GameMode.count();
	}

	@Override
	public ArcadeSim createSim(long seed, int option, Difficulty difficulty, List<PrizePit.Prize> prizes) {
		return game(option).create(seed, mode(option), difficulty);
	}

	@Override
	public double[] ticketSlot() {
		return new double[] {13, 7.6, 14.7};
	}
}
