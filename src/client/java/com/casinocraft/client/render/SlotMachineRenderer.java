package com.casinocraft.client.render;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.client.ClientState;
import com.casinocraft.game.slot.Paylines;
import com.casinocraft.game.slot.ReelMotion;
import com.casinocraft.game.slot.SlotOutcome;
import com.casinocraft.game.slot.SlotReels;
import com.casinocraft.game.slot.SlotSymbol;
import com.mojang.math.Axis;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Reels, winning lines, displays, lever and lamp of the slot machine. */
public final class SlotMachineRenderer extends MachineRenderer<SlotMachineBlockEntity, SlotMachineRenderer.State> {
	private static final Identifier REELS = CasinoCraft.id("textures/entity/slot_reels.png");
	private static final int SHEET_COLUMNS = 5;
	private static final int SHEET_ROWS = 2;

	// Drum geometry in pixels
	private static final double WINDOW_LEFT = 2.1;
	private static final double REEL_PITCH = 2.06;
	private static final double REEL_WIDTH = 1.98;
	private static final double DRUM_Y = 20.25;
	private static final double DRUM_RADIUS = 4.25;
	private static final double DRUM_Z = -(4.55 + DRUM_RADIUS);
	private static final double SYMBOL_ANGLE = Math.toRadians(29);
	private static final int SEGMENTS = 4;
	/** How far the drums can be seen above and below the centre row, in symbols. */
	private static final double VISIBLE = 2.1;

	private static final int LED_RED = 0xFFFF4133;
	private static final int LED_AMBER = 0xFFFFB52E;
	private static final int LED_GREEN = 0xFF52F56B;
	private static final int GOLD = 0xFFFFD75E;
	/** Ticks for which a win stays highlighted, and how long each line is shown. */
	private static final float SHOW_WIN = 600;
	private static final float LINE_TIME = 26;
	private static final float PULL_TIME = 5;
	private static final float RETURN_TIME = 11;

	public static final class State extends MachineRenderState {
		private final double[] positions = new double[SlotReels.REELS];
		private final double[] speeds = new double[SlotReels.REELS];
		private int[] stops = new int[SlotReels.REELS];
		private float spinTime;
		private @Nullable SlotOutcome outcome;
		private long credit;
		private long bet;
		private long win;
		private boolean jackpot;
		private boolean bigWin;
	}

	public SlotMachineRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	public void extractRenderState(SlotMachineBlockEntity machine, State state, float partialTick, Vec3 camera, ModelFeatureRenderer.@Nullable CrumblingOverlay crumbling) {
		super.extractRenderState(machine, state, partialTick, camera, crumbling);
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			state.positions[reel] = machine.reelPosition(reel, partialTick);
			state.speeds[reel] = machine.reelPosition(reel, partialTick - 1) - state.positions[reel];
		}
		state.stops = machine.stops();
		state.spinTime = machine.spinTime(partialTick);
		state.outcome = machine.shownOutcome();
		state.credit = machine.shownCredit();
		state.bet = machine.shownBet();
		state.win = machine.shownWin();
		state.jackpot = machine.hitJackpot();
		state.bigWin = state.win >= SlotMachineBlockEntity.BIG_WIN * machine.spinLineBet() * machine.spinLines();
	}

	@Override
	protected void draw(State state, Canvas canvas, boolean detailed) {
		float sinceStop = state.spinTime - ReelMotion.duration(state.stops);
		boolean showWin = state.win > 0 && sinceStop >= 0 && sinceStop < SHOW_WIN;
		canvas.bright(REELS, mesh -> drawReels(mesh, state, showWin));
		if (detailed) {
			canvas.light(REELS, mesh -> drawBlur(mesh, state));
			canvas.glass(mesh -> mesh.front(2.1, 16.9, 12.4, 23.6, -4.05, Sprite.FULL));
			this.drawDisplays(state, canvas, showWin, sinceStop);
			canvas.insertedMoney(11.7, 8.7, -1.6, false);
		}
		if (showWin) {
			canvas.light(mesh -> drawWins(mesh, state, sinceStop));
		} else if (sinceStop < 0) {
			canvas.light(mesh -> drawTension(mesh, state));
		}
		this.drawLever(state, canvas);
		this.drawLamp(state, canvas, showWin, sinceStop);
	}

	// --- reels -----------------------------------------------------------------------------------------------------------

	private static Sprite cell(SlotSymbol symbol) {
		int column = symbol.ordinal() % SHEET_COLUMNS;
		int row = symbol.ordinal() / SHEET_COLUMNS;
		// Half a texel of margin keeps neighbouring symbols out of the filter.
		double marginS = 0.5 / 640;
		double marginT = 0.5 / 256;
		return new Sprite((float) ((double) column / SHEET_COLUMNS + marginS), (float) ((double) row / SHEET_ROWS + marginT),
			(float) ((column + 1.0) / SHEET_COLUMNS - marginS), (float) ((row + 1.0) / SHEET_ROWS - marginT));
	}

	private static double reelLeft(int reel) {
		return WINDOW_LEFT + 0.04 + reel * REEL_PITCH;
	}

	private static double drumY(double offset, double radius) {
		return DRUM_Y - Math.sin(offset * SYMBOL_ANGLE) * radius;
	}

	private static double drumZ(double offset, double radius) {
		return DRUM_Z + Math.cos(offset * SYMBOL_ANGLE) * radius;
	}

	/** Part of a reel strip between two offsets from the centre row, counted in symbols downwards. */
	private static void drumStrip(Mesh mesh, int reel, double from, double to, Sprite sprite, double radius, int rgb, float alpha) {
		double left = reelLeft(reel);
		for (int segment = 0; segment < SEGMENTS; segment++) {
			double a = (double) segment / SEGMENTS;
			double b = (segment + 1.0) / SEGMENTS;
			double offsetA = from + (to - from) * a;
			double offsetB = from + (to - from) * b;
			double shade = Math.pow(Math.max(Math.cos((offsetA + offsetB) / 2 * SYMBOL_ANGLE), 0), 1.3);
			int color = multiply(rgb, shade);
			mesh.color(withAlpha(color, alpha));
			double yA = drumY(offsetA, radius);
			double zA = drumZ(offsetA, radius);
			double yB = drumY(offsetB, radius);
			double zB = drumZ(offsetB, radius);
			mesh.vertex(left, yB, zB, sprite.s0(), sprite.t(b), 0, 1, 0);
			mesh.vertex(left + REEL_WIDTH, yB, zB, sprite.s1(), sprite.t(b), 0, 1, 0);
			mesh.vertex(left + REEL_WIDTH, yA, zA, sprite.s1(), sprite.t(a), 0, 1, 0);
			mesh.vertex(left, yA, zA, sprite.s0(), sprite.t(a), 0, 1, 0);
		}
	}

	private static int multiply(int color, double factor) {
		int red = (int) ((color >> 16 & 0xFF) * factor);
		int green = (int) ((color >> 8 & 0xFF) * factor);
		int blue = (int) ((color & 0xFF) * factor);
		return 0xFF000000 | red << 16 | green << 8 | blue;
	}

	private static void drawReels(Mesh mesh, State state, boolean showWin) {
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			double position = state.positions[reel];
			for (int stop = (int) Math.floor(position - VISIBLE + 0.5); stop <= Math.ceil(position + VISIBLE - 0.5); stop++) {
				double offset = stop - position;
				int row = (int) Math.round(offset) + 1;
				boolean dimmed = showWin && !isWinning(state, reel, row);
				drumStrip(mesh, reel, offset - 0.5, offset + 0.5, cell(SlotReels.symbolAt(reel, stop)), DRUM_RADIUS, dimmed ? 0x8C8C98 : 0xFFFFFF, 1);
			}
		}
	}

	/** Smears moving symbols along their path; cheaper and steadier than a blurred texture. */
	private static void drawBlur(Mesh mesh, State state) {
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			double speed = state.speeds[reel];
			if (speed < 0.25) {
				continue;
			}
			double position = state.positions[reel];
			for (int copy = 1; copy <= 3; copy++) {
				double shift = speed * 0.28 * copy;
				for (int stop = (int) Math.floor(position - VISIBLE); stop <= Math.ceil(position + VISIBLE); stop++) {
					double offset = stop - position - shift;
					drumStrip(mesh, reel, offset - 0.5, offset + 0.5, cell(SlotReels.symbolAt(reel, stop)), DRUM_RADIUS + 0.02 * copy, 0xFFFFFF, 0.42F - copy * 0.08F);
				}
			}
		}
	}

	// --- winning lines -----------------------------------------------------------------------------------------------------

	private static boolean isWinning(State state, int reel, int row) {
		if (state.outcome == null) {
			return false;
		}
		for (SlotOutcome.LineWin win : state.outcome.lineWins()) {
			if (reel < win.count() && Paylines.row(win.line(), reel) == row) {
				return true;
			}
		}
		return row >= 0 && row < SlotReels.ROWS && (state.jackpot || SlotSymbol.CROWN.pay(state.outcome.crowns()) > 0)
			&& SlotReels.visible(reel, state.stops[reel], row) == SlotSymbol.CROWN;
	}

	private static double centerX(int reel) {
		return reelLeft(reel) + REEL_WIDTH / 2;
	}

	private static void drawWins(Mesh mesh, State state, float sinceStop) {
		if (state.outcome == null) {
			return;
		}
		int lines = state.outcome.lineWins().size();
		boolean crowns = state.jackpot || SlotSymbol.CROWN.pay(state.outcome.crowns()) > 0;
		int entries = lines + (crowns ? 1 : 0);
		if (entries == 0) {
			return;
		}
		// All lines light up together first, then one after the other.
		boolean together = sinceStop < LINE_TIME * 1.5F;
		int current = (int) ((sinceStop - LINE_TIME * 1.5F) / LINE_TIME) % entries;
		for (int i = 0; i < lines; i++) {
			if (together || i == current) {
				drawLine(mesh, state.outcome.lineWins().get(i), 0.65F + 0.35F * pulse(state.time, 10));
			}
		}
		if (crowns && (together || current == lines)) {
			mesh.color(withAlpha(GOLD, 0.6F + 0.4F * pulse(state.time, 8)));
			for (int reel = 0; reel < SlotReels.REELS; reel++) {
				for (int row = 0; row < SlotReels.ROWS; row++) {
					if (SlotReels.visible(reel, state.stops[reel], row) == SlotSymbol.CROWN) {
						symbolFrame(mesh, reel, row, 0.2);
					}
				}
			}
		}
	}

	private static void symbolFrame(Mesh mesh, int reel, int row, double thickness) {
		double y = drumY(row - 1, DRUM_RADIUS);
		double half = row == 1 ? 1.02 : 0.95;
		mesh.frame(reelLeft(reel) + 0.02, y - half, reelLeft(reel) + REEL_WIDTH - 0.02, y + half, drumZ(row == 1 ? 0 : 0.55, DRUM_RADIUS) + 0.12, thickness);
	}

	private static void drawLine(Mesh mesh, SlotOutcome.LineWin win, float strength) {
		int line = win.line();
		mesh.color(withAlpha(Paylines.color(line), strength));
		double z = -4.35;
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			int row = Paylines.row(line, reel);
			if (reel < win.count()) {
				symbolFrame(mesh, reel, row, 0.16);
			}
			double y = drumY(row - 1, DRUM_RADIUS);
			if (reel == 0) {
				mesh.stroke(WINDOW_LEFT, y, z, reel < win.count() ? reelLeft(0) : centerX(0), y, z, 0.26);
			}
			if (reel == SlotReels.REELS - 1) {
				mesh.stroke(reel < win.count() ? reelLeft(reel) + REEL_WIDTH : centerX(reel), y, z, WINDOW_LEFT + SlotReels.REELS * REEL_PITCH, y, z, 0.26);
				continue;
			}
			// Framed symbols stay readable, so the line only bridges the space outside of the frames.
			double nextY = drumY(Paylines.row(line, reel + 1) - 1, DRUM_RADIUS);
			double startX = reel < win.count() ? reelLeft(reel) + REEL_WIDTH - 0.1 : centerX(reel);
			double endX = reel + 1 < win.count() ? reelLeft(reel + 1) + 0.1 : centerX(reel + 1);
			mesh.stroke(startX, y, z, endX, nextY, z, 0.26);
		}
	}

	/** Two crowns are in and the next one could be the third: the reel in question glows. */
	private static void drawTension(Mesh mesh, State state) {
		for (int reel = 1; reel < SlotReels.REELS; reel++) {
			if (ReelMotion.hasTension(reel, state.stops) && state.spinTime >= ReelMotion.stopTick(reel - 1, state.stops)
				&& state.spinTime < ReelMotion.stopTick(reel, state.stops)) {
				mesh.color(withAlpha(GOLD, 0.35F + 0.65F * pulse(state.time, 6)));
				mesh.frame(reelLeft(reel) - 0.05, 16.95, reelLeft(reel) + REEL_WIDTH + 0.05, 23.55, -4.3, 0.22);
			}
		}
	}

	// --- cabinet ---------------------------------------------------------------------------------------------------------

	private void drawDisplays(State state, Canvas canvas, boolean showWin, float sinceStop) {
		double z = -3.86;
		String[] labels = {"credit", "bet", "win"};
		// A win counts up while the coins ring.
		double counted = Math.clamp(sinceStop / Math.clamp(state.win, 12, 60), 0, 1);
		long[] values = {state.credit, state.bet, showWin ? Math.round(state.win * counted) : 0};
		int[] colors = {LED_GREEN, LED_AMBER, LED_RED};
		for (int i = 0; i < 3; i++) {
			double x = 3.95 + i * 3.3;
			canvas.centeredText(Component.translatable("gui.casinocraft." + labels[i]), x, 15.62, z, 0.42, 0xFFB9BFCC);
			canvas.led(values[i], x, 14.05, z, 1.0, 3.0, colors[i], 0.5);
		}
		boolean lit = !state.jackpot || !showWin || pulse(state.time, 8) > 0.4F;
		canvas.centeredText(Component.translatable("gui.casinocraft.jackpot"), 7.25, 26.2, -2.56, 0.5, GOLD);
		if (lit) {
			canvas.led(state.jackpot && showWin ? state.win : ClientState.jackpots().slots(), 7.25, 24.95, -2.56, 0.95, 11.5, LED_RED, 0.5);
		}
	}

	private void drawLever(State state, Canvas canvas) {
		float time = state.spinTime;
		double pulled = 0;
		if (time < PULL_TIME) {
			double t = time / PULL_TIME;
			pulled = Math.sin(t * Math.PI / 2);
		} else if (time < PULL_TIME + RETURN_TIME) {
			double t = (time - PULL_TIME) / RETURN_TIME;
			// Springs back and swings out.
			pulled = Math.exp(-4 * t) * Math.cos(t * 9) * (1 - t);
		}
		float angle = (float) (pulled * 78);
		canvas.at(15.05, 15.5, -8.3, () -> canvas.rotated(Axis.XP.rotationDegrees(angle), () -> canvas.parts(mesh -> {
			mesh.at(0, 0, 0).box(-0.45, -0.75, -0.75, 0.35, 0.75, 0.75, PartsAtlas.CHROME);
			mesh.box(-0.22, 0.75, -0.22, 0.22, 6.8, 0.22, PartsAtlas.CHROME);
			mesh.at(0, 7.5, 0).sphere(0.95, -1, 8, 12, PartsAtlas.RED);
		})));
	}

	private void drawLamp(State state, Canvas canvas, boolean showWin, float sinceStop) {
		float brightness = 0.3F;
		int color = 0xFFFF4A32;
		if (showWin && sinceStop < (state.jackpot ? SHOW_WIN : state.bigWin ? 200 : 50)) {
			brightness = 0.4F + 0.6F * pulse(state.time, state.jackpot ? 5 : 9);
			color = state.jackpot ? 0xFFFF3B3B : GOLD;
		}
		float shown = brightness;
		int tint = multiply(color, 0.6 + 0.4 * brightness);
		canvas.bright(PartsAtlas.TEXTURE, mesh -> {
			mesh.color(tint).at(7.25, 32, -8.55).disc(1.15, 1.3, 12, PartsAtlas.PLAIN, PartsAtlas.PLAIN, false);
			mesh.at(7.25, 33.3, -8.55).sphere(1.15, 0, 4, 12, PartsAtlas.PLAIN);
		});
		canvas.glow(7.25, 33.2, -8.55, 2.6 + 3.2 * shown, withAlpha(color, 0.55F * shown));
	}
}
