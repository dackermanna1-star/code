package com.casinocraft.client.render;

import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.client.ClientState;
import com.casinocraft.client.screen.CoinPusherScreen;
import com.casinocraft.currency.Winnings;
import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.game.pusher.PusherPhysics;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Shelf, coins, prizes, chute, tray and glass of the coin pusher. */
public final class CoinPusherRenderer extends MachineRenderer<CoinPusherBlockEntity, CoinPusherRenderer.State> {
	private static final double DECK_Y = 13;
	private static final double BACK_Z = -29;
	private static final double TRAY_Y = 7.72;
	private static final int MAX_TRAY_COINS = 36;
	private static final int LED_RED = 0xFFFF4133;
	private static final int LED_GREEN = 0xFF52F56B;
	private static final int GOLD = 0xFFFFD75E;

	public static final class State extends MachineRenderState {
		private final List<Body> bodies = new ArrayList<>();
		private double shelfFront;
		private double aim;
		private boolean running;
		private Winnings tray = Winnings.NONE;
		private long credit;
	}

	/** Position in pixels of the machine's frame; {@code y} is the underside. */
	private record Body(BodyKind kind, double x, double y, double z, double tiltX, double tiltZ, int id) {
	}

	public CoinPusherRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	public void extractRenderState(CoinPusherBlockEntity machine, State state, float partialTick, Vec3 camera, ModelFeatureRenderer.@Nullable CrumblingOverlay crumbling) {
		super.extractRenderState(machine, state, partialTick, camera, crumbling);
		double t = machine.syncProgress(partialTick);
		state.bodies.clear();
		for (CoinPusherBlockEntity.FieldBody body : machine.field()) {
			state.bodies.add(new Body(body.kind, 16 + body.x(t) * 16, DECK_Y + body.y(t) * 16, BACK_Z + body.z(t) * 16, body.tiltX(t), body.tiltZ(t), body.id));
		}
		state.shelfFront = machine.shelfFront(t) * 16;
		state.aim = CoinPusherScreen.aim(machine, partialTick);
		state.running = machine.isRunning();
		state.tray = machine.shownTray();
		state.credit = machine.shownCredit();
	}

	@Override
	protected void draw(State state, Canvas canvas, boolean detailed) {
		int sides = detailed ? 14 : 8;
		canvas.parts(mesh -> {
			drawShelf(mesh, state.shelfFront);
			for (Body body : state.bodies) {
				drawBody(mesh, body, sides);
			}
			drawChute(mesh, state.aim);
			drawTray(mesh, state.tray, sides);
		});
		canvas.light(mesh -> drawLights(mesh, state));
		if (detailed) {
			for (Body body : state.bodies) {
				if (body.kind() == BodyKind.JACKPOT_TOKEN) {
					canvas.glow(body.x(), body.y() + 0.6, body.z(), 2.2 + 0.7 * pulse(state.time, 16), withAlpha(0xFFFF5AC8, 0.5F));
				}
			}
			canvas.led(state.credit, 28.4, 25.32, -1.96, 0.72, 5.5, LED_GREEN, 1);
			canvas.insertedMoney(28.5, 7.8, -0.85, false);
		}
		canvas.centeredText(Component.translatable("gui.casinocraft.jackpot"), 7.4, 25.36, -1.96, 0.68, GOLD);
		canvas.led(ClientState.jackpots().coinPusher(), 16, 25.27, -1.96, 0.85, 12, LED_RED, 0.5);
		canvas.glass(CoinPusherRenderer::drawGlass);
	}

	private static void drawShelf(Mesh mesh, double front) {
		double y0 = DECK_Y + 0.02;
		double y1 = DECK_Y + PusherPhysics.SHELF_HEIGHT * 16;
		double half = PusherPhysics.HALF_WIDTH * 16 - 0.05;
		mesh.color(-1).at(16, 0, BACK_Z);
		mesh.top(-half, 0.2, half, front, y1, PartsAtlas.SHELF);
		mesh.front(-half, y0, half, y1 - 0.25, front, PartsAtlas.HAZARD);
		mesh.front(-half, y1 - 0.25, half, y1, front, PartsAtlas.CHROME);
	}

	private static void drawBody(Mesh mesh, Body body, int sides) {
		mesh.color(-1).at(body.x(), body.y(), body.z()).lean(body.tiltX(), body.tiltZ());
		boolean underside = Math.abs(body.tiltX()) + Math.abs(body.tiltZ()) > 0.35;
		drawKind(mesh, body.kind(), sides, underside);
	}

	private static void drawKind(Mesh mesh, BodyKind kind, int sides, boolean underside) {
		double radius = kind.radius * 16;
		// Slightly thinner than the physics believe, so stacked faces never touch.
		double height = kind.thickness * 16 - 0.012;
		switch (kind) {
			case COIN -> mesh.disc(radius, height, sides, PartsAtlas.COIN_FACE, PartsAtlas.COIN_EDGE, underside);
			case GOLD_TOKEN -> mesh.disc(radius, height, sides, PartsAtlas.TOKEN_FACE, PartsAtlas.TOKEN_EDGE, underside);
			case JACKPOT_TOKEN -> mesh.disc(radius, height, sides, PartsAtlas.JACKPOT_FACE, PartsAtlas.JACKPOT_EDGE, underside);
			case EMERALD -> mesh.gem(radius, height, PartsAtlas.EMERALD);
			case DIAMOND -> mesh.gem(radius, height, PartsAtlas.DIAMOND);
		}
	}

	/** Carriage on the rail that lets go of the coin. */
	private static void drawChute(Mesh mesh, double aim) {
		mesh.color(-1).at(16 + aim * 16, 0, -26);
		mesh.box(-1.7, 24.55, -1.1, 1.7, 25.6, 1.1, PartsAtlas.CHROME);
		mesh.box(-1.6, 21.6, -0.9, -1.3, 24.55, 1.1, PartsAtlas.GOLD);
		mesh.box(1.3, 21.6, -0.9, 1.6, 24.55, 1.1, PartsAtlas.GOLD);
		mesh.box(-1.3, 21.6, -0.9, 1.3, 24.55, -0.7, PartsAtlas.GOLD);
		mesh.box(-1.6, 22.9, 0.95, 1.6, 23.7, 1.15, PartsAtlas.RED);
	}

	/** Coins waiting to be collected. The heap is decorative, but its size follows the real amount. */
	private static void drawTray(Mesh mesh, Winnings tray, int sides) {
		int coins = tray.coins() <= 0 ? 0 : (int) Math.min(Math.ceil(4 * Math.pow(tray.coins(), 0.45)), MAX_TRAY_COINS);
		coins = (int) Math.min(coins, tray.coins());
		for (int i = 0; i < coins; i++) {
			double x = 16 + (hash(i, 1) - 0.5) * (22 - Math.min(i / 12, 2) * 5);
			double z = -6 + (hash(i, 2) - 0.5) * 3;
			double layer = (i / 12) * 0.38;
			mesh.color(-1).at(x, TRAY_Y + 0.05 + layer, z).lean((hash(i, 3) - 0.5) * 0.3, (hash(i, 4) - 0.5) * 0.3);
			drawKind(mesh, BodyKind.COIN, sides, false);
		}
		int gems = Math.min(tray.emeralds(), 6) + Math.min(tray.diamonds(), 6);
		for (int i = 0; i < gems; i++) {
			BodyKind kind = i < Math.min(tray.emeralds(), 6) ? BodyKind.EMERALD : BodyKind.DIAMOND;
			mesh.color(-1).at(16 + (hash(i, 5) - 0.5) * 20, TRAY_Y + 0.4, -4.8);
			drawKind(mesh, kind, sides, false);
		}
	}

	private static double hash(int index, int salt) {
		double value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
		return value - Math.floor(value);
	}

	/** A pointer shows where the next coin lands, and a light travels along the shelf while the machine runs. */
	private static void drawLights(Mesh mesh, State state) {
		double shelfTop = DECK_Y + PusherPhysics.SHELF_HEIGHT * 16;
		mesh.at(16 + state.aim * 16, 0, -26);
		mesh.color(withAlpha(0xFF7DF3FF, 0.16F));
		mesh.screen(-0.9, shelfTop, 0.9, 21.6, 0, PartsAtlas.PLAIN);
		mesh.color(withAlpha(0xFF7DF3FF, 0.35F + 0.3F * pulse(state.time, 20)));
		mesh.at(16 + state.aim * 16, shelfTop + 0.02, -26).disc(1.35, 0.01, 16, PartsAtlas.PLAIN, PartsAtlas.PLAIN, false);
		if (!state.running) {
			return;
		}
		double half = PusherPhysics.HALF_WIDTH * 16;
		double position = (state.time * 0.4) % (2 * half + 6) - half - 3;
		double x0 = Math.max(position - 1.5, -half);
		double x1 = Math.min(position + 1.5, half);
		if (x0 < x1) {
			mesh.color(withAlpha(GOLD, 0.7F)).at(16, 0, BACK_Z);
			mesh.screen(x0, shelfTop - 0.24, x1, shelfTop - 0.02, state.shelfFront + 0.03, PartsAtlas.PLAIN);
		}
	}

	private static void drawGlass(Mesh mesh) {
		mesh.color(-1).at(0, 0, 0);
		mesh.front(2.2, DECK_Y, 29.8, 25, -3.4, Sprite.FULL);
		mesh.left(15.8, -28, 25, -4, 1.6, Sprite.FULL);
		mesh.right(15.8, -28, 25, -4, 30.4, Sprite.FULL);
	}
}
