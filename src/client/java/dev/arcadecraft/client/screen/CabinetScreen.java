package dev.arcadecraft.client.screen;

import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvent;
import org.jspecify.annotations.Nullable;

/** Cabinet controls. The menu itself is drawn on the cabinet's monitor. */
public final class CabinetScreen extends MachineScreen<CabinetBlockEntity> {
	/** Last selection, so coming back to a cabinet continues where the player left off. */
	private static int lastGame;
	private static int lastMode;

	private int game = lastGame;
	private int mode = lastMode;

	CabinetScreen(CabinetBlockEntity machine) {
		super(machine, 0xFFFF4FA8);
	}

	public CabinetGame game() {
		return CabinetGame.byIndex(game);
	}

	public GameMode mode() {
		return GameMode.byIndex(mode);
	}

	/** Short reason why the start button is dead, in the monitor's own font. */
	public @Nullable String blockerText() {
		return blocker() == null ? null : "NEED " + machine.price() + (machine.price() == 1 ? " TOKEN" : " TOKENS");
	}

	@Override
	protected int option() {
		return CabinetBlockEntity.option(game(), mode());
	}

	@Override
	protected void menuButton(int button) {
		if (result() != null) {
			if (button == SimInput.A || button == SimInput.B) {
				clearResult();
				machine.setView(null);
				click(ModSounds.CABINET_SELECT);
			}
			return;
		}
		switch (button) {
			case SimInput.LEFT -> game = Math.floorMod(game - 1, CabinetGame.count());
			case SimInput.RIGHT -> game = (game + 1) % CabinetGame.count();
			case SimInput.UP -> mode = Math.floorMod(mode - 1, GameMode.count());
			case SimInput.DOWN -> mode = (mode + 1) % GameMode.count();
			default -> {
				if (button == SimInput.A) {
					start();
				}
				return;
			}
		}
		lastGame = game;
		lastMode = mode;
		click(ModSounds.CABINET_MOVE);
	}

	private void click(SoundEvent sound) {
		minecraft.getSoundManager().play(SimpleSoundInstance.forUI(sound, 1, 0.4F));
	}

	@Override
	protected boolean mouseStarts() {
		return true;
	}

	@Override
	protected boolean hasPanel() {
		return false;
	}

	@Override
	protected Component controls() {
		SessionView view = playing();
		String state = view != null ? CabinetBlockEntity.game(view.option()).id() : result() != null ? "cabinet_result" : "cabinet_menu";
		return Component.translatable("gui.arcadecraft.controls." + state);
	}
}
