package com.casinocraft.client.render;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity.Phase;
import com.casinocraft.client.ClientState;
import com.casinocraft.client.screen.RouletteScreen;
import com.casinocraft.game.roulette.BallPath;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.game.roulette.RouletteWheel;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Wheel, ball, chips and result board of the roulette table. */
public final class RouletteTableRenderer extends MachineRenderer<RouletteBlockEntity, RouletteTableRenderer.State> {
	private static final Identifier WHEEL = CasinoCraft.id("textures/entity/roulette_wheel.png");
	private static final Identifier LAYOUT = CasinoCraft.id("textures/entity/roulette_layout.png");

	private static final double WHEEL_X = RouletteBlockEntity.WHEEL_U;
	private static final double WHEEL_Z = -RouletteBlockEntity.WHEEL_W;
	/** Radius of the ball track; {@link BallPath} radii are relative to it. */
	private static final double TRACK_RADIUS = 12.2;
	private static final double ROTOR_RADIUS = 11.5;
	private static final double BALL_RADIUS = 0.42;

	/** Cross sections as pairs of radius and height, from the outside to the inside. */
	private static final double[][] BOWL = {{13.6, 13}, {13.6, 15.7}, {12.95, 15.7}, {12.85, 15.45}, {12.2, 15.0}, {ROTOR_RADIUS, 14.45}};
	private static final double[][] ROTOR = {
		{ROTOR_RADIUS, 14.4}, {ROTOR_RADIUS * 0.985, 14.4}, {ROTOR_RADIUS * 0.78, 14.0}, {ROTOR_RADIUS * 0.765, 13.5}, {ROTOR_RADIUS * 0.52, 13.5},
		{ROTOR_RADIUS * 0.515, 14.0}, {ROTOR_RADIUS * 0.34, 14.45}, {ROTOR_RADIUS * 0.17, 15.2}
	};
	private static final int SIDES = RouletteWheel.POCKETS;

	private static final double CHIP_RADIUS = 0.66;
	private static final double CHIP_HEIGHT = 0.2;
	private static final int MAX_STACK = 12;
	private static final int[] RIM_COLORS = {0xFFFFE08A, 0xFF7FD0FF, 0xFFFF9BD2, 0xFF9DFFB0, 0xFFFFB37A, 0xFFC9A6FF, 0xFFFFFFFF, 0xFFFF7A7A};
	private static final int GOLD = 0xFFFFD75E;

	public static final class State extends MachineRenderState {
		private Phase phase = Phase.BETTING;
		private double rotor;
		private BallPath.Sample ball = new BallPath.Sample(0, BallPath.POCKET_RADIUS, 0);
		private int number;
		private int countdown;
		private int hovered = -1;
		private int players;
		private List<Integer> history = List.of();
		private final List<Stack> stacks = new ArrayList<>();
	}

	/** Chips of one player on one spot. */
	private record Stack(double x, double z, int player, List<Integer> chips) {
	}

	public RouletteTableRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	public void extractRenderState(RouletteBlockEntity table, State state, float partialTick, Vec3 camera, ModelFeatureRenderer.@Nullable CrumblingOverlay crumbling) {
		super.extractRenderState(table, state, partialTick, camera, crumbling);
		state.phase = table.phase();
		state.rotor = table.rotorAngle(partialTick);
		state.ball = table.ball(partialTick);
		state.number = table.number();
		state.countdown = table.countdownSeconds();
		state.history = List.copyOf(table.history());
		state.hovered = RouletteScreen.hoveredSpot(table);
		state.players = table.bets().size();
		state.stacks.clear();
		int player = 0;
		for (long[] stakes : table.bets().values()) {
			for (int spot = 0; spot < RouletteBet.COUNT; spot++) {
				if (stakes[spot] > 0) {
					state.stacks.add(stack(spot, player, table.bets().size(), stakes[spot]));
				}
			}
			player++;
		}
	}

	/** Several players share a spot by placing their chips in a small circle. */
	private static Stack stack(int spot, int player, int players, long stake) {
		RouletteLayout.Spot area = RouletteLayout.spot(spot);
		double offset = players > 1 ? 0.62 : 0;
		double angle = player * 2 * Math.PI / Math.max(players, 1);
		List<Integer> values = ClientState.rules().chips();
		List<Integer> chips = new ArrayList<>();
		for (int chip = Math.min(values.size(), PartsAtlas.CHIP_FACES.length) - 1; chip >= 0 && chips.size() < MAX_STACK; chip--) {
			for (; stake >= values.get(chip) && chips.size() < MAX_STACK; stake -= values.get(chip)) {
				chips.add(chip);
			}
		}
		if (chips.isEmpty()) {
			chips.add(0);
		}
		return new Stack(area.centerX() + Math.cos(angle) * offset, -area.centerZ() + Math.sin(angle) * offset, player, chips);
	}

	@Override
	protected void draw(State state, Canvas canvas, boolean detailed) {
		canvas.solid(LAYOUT, mesh -> mesh.top(RouletteLayout.LEFT, -RouletteLayout.FRONT - RouletteLayout.DEPTH,
			RouletteLayout.LEFT + RouletteLayout.WIDTH, -RouletteLayout.FRONT, RouletteLayout.HEIGHT, Sprite.FULL));
		canvas.solid(WHEEL, mesh -> drawRotor(mesh, state.rotor));
		canvas.parts(mesh -> {
			drawBowl(mesh);
			if (detailed) {
				drawFrets(mesh, state.rotor);
			}
			drawTurret(mesh, state.rotor);
			drawBall(mesh, state);
			state.stacks.forEach(stack -> drawStack(mesh, stack, detailed));
			if (state.phase == Phase.RESULT) {
				drawMarker(mesh, state.number);
			}
		});
		canvas.light(mesh -> drawHighlights(mesh, state));
		this.drawBoard(state, canvas);
		if (detailed) {
			canvas.insertedMoney(35, 14.3, -0.92, true);
		}
	}

	// --- wheel -----------------------------------------------------------------------------------------------------------

	/** Clockwise angles, seen from above, start at the far side of the table. */
	private static double x(double angle, double radius) {
		return Math.sin(angle) * radius;
	}

	private static double z(double angle, double radius) {
		return -Math.cos(angle) * radius;
	}

	private interface Coordinates {
		float[] at(int ring, double angle, double radius, boolean outer);
	}

	/** Revolves a profile around the wheel's axis. */
	private static void revolve(Mesh mesh, double[][] profile, double turn, Coordinates texture) {
		for (int ring = 0; ring < profile.length - 1; ring++) {
			double r0 = profile[ring][0];
			double y0 = profile[ring][1];
			double r1 = profile[ring + 1][0];
			double y1 = profile[ring + 1][1];
			double length = Math.hypot(r1 - r0, y1 - y0);
			// The surface normal in the plane of the profile; profiles run inwards, so this points up or out.
			double normalR = (y1 - y0) / length;
			double normalY = (r0 - r1) / length;
			for (int side = 0; side < SIDES; side++) {
				double a0 = (side - 0.5) * RouletteWheel.POCKET_ANGLE;
				double a1 = (side + 0.5) * RouletteWheel.POCKET_ANGLE;
				ringCorner(mesh, a0, r0, y0, turn, normalR, normalY, texture.at(ring, a0, r0, true));
				ringCorner(mesh, a0, r1, y1, turn, normalR, normalY, texture.at(ring, a0, r1, false));
				ringCorner(mesh, a1, r1, y1, turn, normalR, normalY, texture.at(ring, a1, r1, false));
				ringCorner(mesh, a1, r0, y0, turn, normalR, normalY, texture.at(ring, a1, r0, true));
			}
		}
	}

	private static void ringCorner(Mesh mesh, double angle, double radius, double y, double turn, double normalR, double normalY, float[] uv) {
		double turned = angle + turn;
		mesh.vertex(x(turned, radius), y, z(turned, radius), uv[0], uv[1], (float) x(turned, normalR), (float) normalY, (float) z(turned, normalR));
	}

	private static void drawRotor(Mesh mesh, double turn) {
		mesh.at(WHEEL_X, 0, WHEEL_Z);
		revolve(mesh, ROTOR, turn, (ring, angle, radius, outer) -> {
			// The texture is a view from above, so it is simply projected onto the rotor.
			double scale = 0.498 / ROTOR_RADIUS;
			return new float[] {(float) (0.5 + x(angle, radius) * scale), (float) (0.5 + z(angle, radius) * scale)};
		});
	}

	private static void drawBowl(Mesh mesh) {
		mesh.at(WHEEL_X, 0, WHEEL_Z).color(-1);
		revolve(mesh, BOWL, 0, (ring, angle, radius, outer) -> {
			Sprite sprite = ring == 2 ? PartsAtlas.GOLD : PartsAtlas.WOOD;
			return new float[] {sprite.s(0.5 + 0.45 * Math.sin(angle * 3)), sprite.t(outer ? 0.35 : 0.1)};
		});
		// Diamond-shaped deflectors on the slope below the track.
		for (int i = 0; i < 8; i++) {
			double angle = (i + 0.5) * Math.PI / 4;
			mesh.at(WHEEL_X + x(angle, 12.0), 14.92, WHEEL_Z + z(angle, 12.0)).sphere(i % 2 == 0 ? 0.3 : 0.22, 0, 2, 4, PartsAtlas.CHROME);
		}
	}

	/** The little walls between the pockets. */
	private static void drawFrets(Mesh mesh, double turn) {
		mesh.at(WHEEL_X, 0, WHEEL_Z).color(-1);
		double inner = ROTOR_RADIUS * 0.52;
		double outer = ROTOR_RADIUS * 0.77;
		Sprite gold = PartsAtlas.GOLD;
		for (int i = 0; i < SIDES; i++) {
			double angle = (i + 0.5) * RouletteWheel.POCKET_ANGLE + turn;
			double halfWidth = 0.05;
			double cos = Math.cos(angle);
			double sin = Math.sin(angle);
			double x0 = x(angle, inner);
			double z0 = z(angle, inner);
			double x1 = x(angle, outer);
			double z1 = z(angle, outer);
			double sideX = cos * halfWidth;
			double sideZ = sin * halfWidth;
			double base = 13.5;
			double top = 13.95;
			fret(mesh, x0 - sideX, base, z0 - sideZ, x1 - sideX, base, z1 - sideZ, x1 - sideX, top, z1 - sideZ, x0 - sideX, top, z0 - sideZ, gold, (float) -cos, 0, (float) -sin);
			fret(mesh, x1 + sideX, base, z1 + sideZ, x0 + sideX, base, z0 + sideZ, x0 + sideX, top, z0 + sideZ, x1 + sideX, top, z1 + sideZ, gold, (float) cos, 0, (float) sin);
			fret(mesh, x0 - sideX, top, z0 - sideZ, x1 - sideX, top, z1 - sideZ, x1 + sideX, top, z1 + sideZ, x0 + sideX, top, z0 + sideZ, gold, 0, 1, 0);
		}
	}

	private static void fret(Mesh mesh, double x0, double y0, double z0, double x1, double y1, double z1, double x2, double y2, double z2,
		double x3, double y3, double z3, Sprite sprite, float nx, float ny, float nz) {
		mesh.vertex(x0, y0, z0, sprite.s0(), sprite.t1(), nx, ny, nz);
		mesh.vertex(x1, y1, z1, sprite.s1(), sprite.t1(), nx, ny, nz);
		mesh.vertex(x2, y2, z2, sprite.s1(), sprite.t0(), nx, ny, nz);
		mesh.vertex(x3, y3, z3, sprite.s0(), sprite.t0(), nx, ny, nz);
	}

	private static void drawTurret(Mesh mesh, double turn) {
		mesh.color(-1);
		mesh.at(WHEEL_X, 15.2, WHEEL_Z).disc(1.95, 0.35, 16, PartsAtlas.GOLD, PartsAtlas.GOLD, false);
		mesh.at(WHEEL_X, 15.55, WHEEL_Z).disc(0.62, 1.9, 12, PartsAtlas.GOLD, PartsAtlas.GOLD, false);
		mesh.at(WHEEL_X, 17.9, WHEEL_Z).sphere(0.75, -1, 6, 12, PartsAtlas.GOLD);
		for (int arm = 0; arm < 4; arm++) {
			double angle = turn + arm * Math.PI / 2;
			for (int step = 1; step <= 4; step++) {
				mesh.at(WHEEL_X + x(angle, 0.55 * step), 16.7, WHEEL_Z + z(angle, 0.55 * step)).sphere(0.24, -1, 3, 6, PartsAtlas.GOLD);
			}
			mesh.at(WHEEL_X + x(angle, 2.75), 16.7, WHEEL_Z + z(angle, 2.75)).sphere(0.42, -1, 5, 8, PartsAtlas.RED);
		}
	}

	/** Height of the surface the ball rolls on. */
	private static double surface(double radius) {
		for (double[][] profile : new double[][][] {BOWL, ROTOR}) {
			for (int i = 0; i < profile.length - 1; i++) {
				if (radius <= profile[i][0] && radius >= profile[i + 1][0] && profile[i][0] > profile[i + 1][0]) {
					double t = (profile[i][0] - radius) / (profile[i][0] - profile[i + 1][0]);
					return profile[i][1] + (profile[i + 1][1] - profile[i][1]) * t;
				}
			}
		}
		return 13.5;
	}

	private static void drawBall(Mesh mesh, State state) {
		double angle = state.ball.angle() + state.rotor;
		double radius = state.ball.radius() * TRACK_RADIUS;
		mesh.color(-1).at(WHEEL_X + x(angle, radius), surface(radius) + BALL_RADIUS + state.ball.height() * 16, WHEEL_Z + z(angle, radius))
			.sphere(BALL_RADIUS, -1, 8, 12, PartsAtlas.WHITE);
	}

	// --- table -----------------------------------------------------------------------------------------------------------

	private static void drawStack(Mesh mesh, Stack stack, boolean detailed) {
		int sides = detailed ? 16 : 8;
		mesh.color(-1);
		for (int i = 0; i < stack.chips().size(); i++) {
			int chip = stack.chips().get(i);
			// Hand-placed chips never line up perfectly.
			double wobbleX = Math.sin(i * 2.4 + stack.player()) * 0.05;
			double wobbleZ = Math.cos(i * 1.9 + stack.player()) * 0.05;
			mesh.at(stack.x() + wobbleX, RouletteLayout.HEIGHT + i * CHIP_HEIGHT, stack.z() + wobbleZ);
			mesh.disc(CHIP_RADIUS, CHIP_HEIGHT * 0.94, sides, PartsAtlas.CHIP_FACES[chip], PartsAtlas.CHIP_EDGES[chip], false);
		}
	}

	/** The dolly that the croupier puts on the winning number. */
	private static void drawMarker(Mesh mesh, int number) {
		RouletteLayout.Spot spot = RouletteLayout.spot(number);
		double x = spot.x1() - 0.5;
		double z = -spot.z1() + 0.45;
		mesh.color(-1).at(x, RouletteLayout.HEIGHT, z).disc(0.42, 0.3, 12, PartsAtlas.GOLD, PartsAtlas.GOLD, false);
		mesh.at(x, RouletteLayout.HEIGHT + 0.3, z).disc(0.16, 1.0, 8, PartsAtlas.CHROME, PartsAtlas.CHROME, false);
		mesh.at(x, RouletteLayout.HEIGHT + 1.5, z).sphere(0.34, -1, 5, 10, PartsAtlas.GOLD);
	}

	private static void highlight(Mesh mesh, int spot, int color, float alpha) {
		RouletteLayout.Spot area = RouletteLayout.spot(spot);
		mesh.color(withAlpha(color, alpha));
		mesh.top(area.x0(), -area.z1(), area.x1(), -area.z0(), RouletteLayout.HEIGHT + 0.02, PartsAtlas.PLAIN);
	}

	private static void drawHighlights(Mesh mesh, State state) {
		if (state.phase == Phase.RESULT) {
			float strength = 0.25F + 0.35F * pulse(state.time, 12);
			for (int spot = 0; spot < RouletteBet.COUNT; spot++) {
				if (RouletteBet.wins(spot, state.number)) {
					highlight(mesh, spot, spot == state.number ? 0xFFFFFFFF : GOLD, strength);
				}
			}
		} else if (state.hovered >= 0) {
			// Point out every number the hovered bet covers.
			for (int number = 0; number < RouletteWheel.POCKETS; number++) {
				if (number != state.hovered && RouletteBet.wins(state.hovered, number)) {
					highlight(mesh, number, 0xFFFFFFFF, 0.2F);
				}
			}
			highlight(mesh, state.hovered, GOLD, 0.42F);
		}
		if (state.players > 1) {
			// Every player's stacks sit on a ring of their own colour.
			for (Stack stack : state.stacks) {
				mesh.color(withAlpha(RIM_COLORS[stack.player() % RIM_COLORS.length], 0.85F));
				mesh.at(stack.x(), RouletteLayout.HEIGHT + 0.03, stack.z()).disc(CHIP_RADIUS + 0.17, 0.01, 16, PartsAtlas.PLAIN, PartsAtlas.PLAIN, false);
			}
			mesh.at(0, 0, 0);
		}
	}

	static int numberColor(int number) {
		return number == 0 ? 0xFF2FD071 : RouletteWheel.isRed(number) ? 0xFFFF4A4A : 0xFFE6E9F2;
	}

	private void drawBoard(State state, Canvas canvas) {
		double z = -30.04;
		boolean spinning = state.phase == Phase.SPINNING;
		Component title;
		if (spinning) {
			title = Component.translatable("gui.casinocraft.roulette.closed");
		} else if (state.phase == Phase.RESULT) {
			title = colorName(state.number);
		} else if (state.countdown >= 0) {
			title = Component.translatable("gui.casinocraft.roulette.countdown", state.countdown);
		} else {
			title = Component.translatable("gui.casinocraft.roulette.place");
		}
		canvas.centeredText(title, 38, 26.2, z, 0.8, spinning ? 0xFFFF6B5E : state.phase == Phase.RESULT ? numberColor(state.number) : GOLD);
		int shown = state.history.isEmpty() ? -1 : state.history.getFirst();
		if (spinning) {
			canvas.centeredText(Component.literal("•".repeat(1 + (int) (state.time / 6) % 3)), 38, 21.9, z, 2.4, 0xFFB9BFCC);
		} else if (shown >= 0) {
			float blink = state.phase == Phase.RESULT ? pulse(state.time, 12) * 0.3F : 0;
			canvas.centeredText(Component.literal(Integer.toString(shown)), 38, 21.9 - blink * 0.2, z, 3.1 + blink, numberColor(shown));
		}
		int from = spinning ? 0 : 1;
		int columns = 8;
		for (int i = 0; i < columns && from + i < state.history.size(); i++) {
			int number = state.history.get(from + i);
			canvas.centeredText(Component.literal(Integer.toString(number)), 31.4 + i * 1.88, 19.9, z, 0.85, withAlpha(numberColor(number), 1 - i * 0.08F));
		}
	}

	static Component colorName(int number) {
		String color = number == 0 ? "green" : RouletteWheel.isRed(number) ? "red" : "black";
		return Component.translatable("gui.casinocraft.roulette.color." + color);
	}
}
