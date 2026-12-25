package dev.arcadecraft.client.screen;

import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.client.camera.FocusCamera;
import dev.arcadecraft.client.game.ClientSessions;
import dev.arcadecraft.client.game.HighScores;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.sim.SimInput;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.Options;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

/**
 * Transparent screen shown while a player stands at a machine. It turns keys and mouse movement into
 * game input and draws the start and result panel; the game itself is the machine in the world.
 */
public abstract class MachineScreen<T extends GameMachineBlockEntity> extends Screen {
	private static final int PANEL_WIDTH = 196;
	private static final int BUTTON_HEIGHT = 18;
	private static final int BOARD_LINES = 5;
	private static final int HINT_HEIGHT = 17;
	/** Ticks to wait for the server before the start button works again. */
	private static final int START_TIMEOUT = 40;

	protected final T machine;
	private final int accent;
	private int held;
	private int tapped;
	private int startTimer;
	private SessionView.@Nullable Result result;
	private ArcadeGui.@Nullable NeonButton startButton;
	private ArcadeGui.@Nullable NeonButton leaveButton;

	protected MachineScreen(T machine, int accent) {
		super(machine.getBlockState().getBlock().getName());
		this.machine = machine;
		this.accent = accent;
	}

	public static MachineScreen<?> create(GameMachineBlockEntity machine) {
		return switch (machine) {
			case CabinetBlockEntity cabinet -> new CabinetScreen(cabinet);
			case ClawMachineBlockEntity claw -> new ClawScreen(claw);
			case WhackBlockEntity whack -> new WhackScreen(whack);
			case BasketballBlockEntity hoops -> new HoopsScreen(hoops);
			default -> throw new IllegalArgumentException("No screen for " + machine);
		};
	}

	public final T machine() {
		return machine;
	}

	// --- game input ---

	/** Input for the next simulation frame. Short taps between two frames are never lost. */
	public final int pollInput() {
		int buttons = held | tapped;
		tapped = 0;
		return SimInput.pack(buttons, axisX(), axisY());
	}

	public final int heldButtons() {
		return held;
	}

	protected float axisX() {
		return 0.5F;
	}

	protected float axisY() {
		return 0.5F;
	}

	protected final float mouseX() {
		return (float) (minecraft.mouseHandler.xpos() / minecraft.getWindow().getScreenWidth());
	}

	protected final float mouseY() {
		return (float) (minecraft.mouseHandler.ypos() / minecraft.getWindow().getScreenHeight());
	}

	/** The local player's running game, or null between games. */
	protected final @Nullable SessionView playing() {
		SessionView view = machine.view();
		return view != null && view.local() && view.result() == null ? view : null;
	}

	private int button(KeyEvent event) {
		Options options = minecraft.options;
		int key = event.key();
		if (options.keyLeft.matches(event) || key == GLFW.GLFW_KEY_LEFT) {
			return SimInput.LEFT;
		}
		if (options.keyRight.matches(event) || key == GLFW.GLFW_KEY_RIGHT) {
			return SimInput.RIGHT;
		}
		if (options.keyUp.matches(event) || key == GLFW.GLFW_KEY_UP) {
			return SimInput.UP;
		}
		if (options.keyDown.matches(event) || key == GLFW.GLFW_KEY_DOWN) {
			return SimInput.DOWN;
		}
		if (options.keyJump.matches(event) || event.isConfirmation()) {
			return SimInput.A;
		}
		return options.keyShift.matches(event) ? SimInput.B : 0;
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		int button = event.isEscape() ? 0 : button(event);
		if (button == 0) {
			return super.keyPressed(event);
		}
		press(button);
		return true;
	}

	@Override
	public boolean keyReleased(KeyEvent event) {
		held &= ~button(event);
		return super.keyReleased(event);
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		if (super.mouseClicked(event, doubleClick)) {
			return true;
		}
		if (playing() != null || mouseStarts()) {
			press(event.button() == GLFW.GLFW_MOUSE_BUTTON_LEFT ? SimInput.A : SimInput.B);
			return true;
		}
		return false;
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		held &= event.button() == GLFW.GLFW_MOUSE_BUTTON_LEFT ? ~SimInput.A : ~SimInput.B;
		return super.mouseReleased(event);
	}

	private void press(int button) {
		boolean repeat = (held & button) != 0;
		held |= button;
		if (playing() != null) {
			if (!repeat) {
				tapped |= button;
			}
		} else if (!repeat) {
			menuButton(button);
		}
	}

	/** A control was pressed while no game is running. */
	protected void menuButton(int button) {
		if (button == SimInput.A) {
			start();
		}
	}

	/** Whether clicking outside a widget counts as the action button between games. */
	protected boolean mouseStarts() {
		return false;
	}

	// --- starting and finishing ---

	protected int option() {
		return 0;
	}

	/** Why a game cannot start right now, or null. */
	protected @Nullable Component blocker() {
		int price = machine.price();
		if (price > 0 && !minecraft.player.hasInfiniteMaterials() && minecraft.player.getInventory().countItem(ModItems.ARCADE_TOKEN) < price) {
			return Component.translatable("gui.arcadecraft.need_tokens", price);
		}
		return null;
	}

	protected final void start() {
		if (startTimer == 0 && playing() == null && blocker() == null) {
			startTimer = START_TIMEOUT;
			ClientPlayNetworking.send(new Payloads.StartGame(machine.getBlockPos(), option()));
		}
	}

	public final boolean isStarting() {
		return startTimer > 0;
	}

	public final void showResult(SessionView.Result finished) {
		result = finished;
		held = 0;
		tapped = 0;
	}

	protected final SessionView.@Nullable Result result() {
		return result;
	}

	protected final void clearResult() {
		result = null;
	}

	@Override
	public void added() {
		super.added();
		FocusCamera.engage(machine);
	}

	@Override
	public void removed() {
		super.removed();
		ClientSessions.flush();
		if (minecraft.getConnection() != null) {
			ClientPlayNetworking.send(new Payloads.LeaveMachine(machine.getBlockPos()));
		}
		FocusCamera.release();
	}

	@Override
	public void tick() {
		if (machine.isRemoved() || !minecraft.player.isAlive() || minecraft.player.isRemoved()) {
			onClose();
			return;
		}
		if (playing() != null) {
			startTimer = 0;
			result = null;
		} else if (startTimer > 0) {
			startTimer--;
		}
		updateButtons();
	}

	// --- drawing ---

	/** Cabinets draw their own menu on the monitor and need no panel. */
	protected boolean hasPanel() {
		return true;
	}

	protected @Nullable String board() {
		return null;
	}

	protected abstract Component controls();

	/** Extra heads-up display while a game runs. */
	protected void renderHud(GuiGraphics graphics, SessionView view) {
	}

	/** Lines describing the last result, most important first. */
	protected List<Component> resultLines(SessionView.Result finished) {
		List<Component> lines = new ArrayList<>();
		lines.add(Component.translatable("gui.arcadecraft.final_score", finished.score()));
		if (finished.rank() > 0) {
			lines.add(Component.translatable(finished.rank() == 1 ? "gui.arcadecraft.new_record" : "gui.arcadecraft.new_rank", finished.rank()));
		}
		lines.add(Component.translatable("gui.arcadecraft.tickets_won", finished.tickets()));
		return lines;
	}

	private int panelHeight() {
		int lines = result == null ? 1 : resultLines(result).size() + 1;
		int boardHeight = board() == null ? 0 : 16 + BOARD_LINES * 11;
		return 40 + lines * 11 + boardHeight + BUTTON_HEIGHT + 24;
	}

	/** The panel sits low so that the machine's marquee and playfield stay in view. */
	private int panelTop() {
		return Math.max(4, height - panelHeight() - HINT_HEIGHT - 6);
	}

	@Override
	protected void init() {
		if (hasPanel()) {
			startButton = addRenderableWidget(new ArcadeGui.NeonButton(0, 0, 110, BUTTON_HEIGHT, Component.empty(), 0xFF3DDC58, this::start));
			leaveButton = addRenderableWidget(new ArcadeGui.NeonButton(0, 0, 60, BUTTON_HEIGHT, Component.translatable("gui.arcadecraft.leave"), 0xFFFF6A5A, this::onClose));
			updateButtons();
		}
	}

	private void updateButtons() {
		if (startButton == null || leaveButton == null) {
			return;
		}
		boolean visible = playing() == null;
		int y = panelTop() + panelHeight() - BUTTON_HEIGHT - 8;
		startButton.setPosition(width / 2 - PANEL_WIDTH / 2 + 10, y);
		leaveButton.setPosition(width / 2 + PANEL_WIDTH / 2 - 70, y);
		startButton.visible = visible;
		leaveButton.visible = visible;
		Component blocker = blocker();
		startButton.active = blocker == null && startTimer == 0;
		startButton.setMessage(blocker != null ? blocker : Component.translatable(result == null ? "gui.arcadecraft.start" : "gui.arcadecraft.play_again"));
	}

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		SessionView view = playing();
		if (view != null) {
			renderHud(graphics, view);
		} else if (hasPanel()) {
			renderPanel(graphics);
		}
		renderHint(graphics, controls());
		super.render(graphics, mouseX, mouseY, partialTick);
	}

	/** Key hints along the bottom edge, shrunk when a large interface scale leaves too little room. */
	private void renderHint(GuiGraphics graphics, Component hint) {
		int half = font.width(hint) / 2;
		float scale = Math.min(1, (width - 16) / (half * 2F));
		graphics.pose().pushMatrix();
		graphics.pose().translate(width / 2F, height - 4);
		graphics.pose().scale(scale, scale);
		graphics.fill(-half - 5, -13, half + 5, 0, 0xA0100A1C);
		graphics.drawCenteredString(font, hint, 0, -10, ArcadeGui.TEXT);
		graphics.pose().popMatrix();
	}

	private void renderPanel(GuiGraphics graphics) {
		int panelHeight = panelHeight();
		int x = (width - PANEL_WIDTH) / 2;
		int y = panelTop();
		ArcadeGui.panel(graphics, x, y, PANEL_WIDTH, panelHeight, accent);
		graphics.pose().pushMatrix();
		graphics.pose().translate(width / 2F, y + 8);
		graphics.pose().scale(1.5F, 1.5F);
		graphics.drawCenteredString(font, title, 0, 0, accent);
		graphics.pose().popMatrix();
		Component price = machine.price() == 0 ? Component.translatable("gui.arcadecraft.free_play") : Component.translatable("gui.arcadecraft.price_tokens", machine.price());
		Component info = Component.translatable("gui.arcadecraft.machine_info", Component.translatable("gui.arcadecraft.difficulty." + machine.difficulty().id()), price);
		graphics.drawCenteredString(font, info, width / 2, y + 25, ArcadeGui.MUTED);
		int line = y + 40;
		if (result != null) {
			boolean first = true;
			for (Component text : resultLines(result)) {
				graphics.drawCenteredString(font, text, width / 2, line, first ? ArcadeGui.GOLD : ArcadeGui.GREEN);
				first = false;
				line += 11;
			}
		} else {
			graphics.drawCenteredString(font, tagline(), width / 2, line, ArcadeGui.TEXT);
			line += 11;
		}
		String board = board();
		if (board != null) {
			line += 5;
			graphics.drawCenteredString(font, Component.translatable("gui.arcadecraft.high_scores"), width / 2, line, ArcadeGui.GOLD);
			line += 12;
			renderBoard(graphics, HighScores.board(board), x + 14, line, PANEL_WIDTH - 28);
		}
	}

	protected Component tagline() {
		return Component.translatable("gui.arcadecraft.tagline." + machine.gameId(option()));
	}

	private void renderBoard(GuiGraphics graphics, List<ScoreEntry> entries, int x, int y, int boardWidth) {
		for (int i = 0; i < BOARD_LINES; i++) {
			int lineY = y + i * 11;
			if (i >= entries.size()) {
				graphics.drawString(font, (i + 1) + ".", x, lineY, 0xFF5A5470);
				continue;
			}
			ScoreEntry entry = entries.get(i);
			int color = entry.player().equals(minecraft.player.getUUID()) ? ArcadeGui.GREEN : ArcadeGui.TEXT;
			String score = Integer.toString(entry.score());
			graphics.drawString(font, (i + 1) + ". " + entry.name(), x, lineY, color);
			graphics.drawString(font, score, x + boardWidth - font.width(score), lineY, color);
		}
	}

	/** The world stays fully visible behind the screen. */
	@Override
	public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	@Override
	public boolean isInGameUi() {
		return true;
	}
}
