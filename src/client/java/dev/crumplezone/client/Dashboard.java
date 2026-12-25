package dev.crumplezone.client;

import dev.crumplezone.Config;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.client.render.CarRenderer;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.net.Payloads;
import dev.crumplezone.physics.Lattice;
import dev.crumplezone.vehicle.VehicleSpec;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import org.joml.Matrix3x2fStack;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Rev counter, speed, warning lights and a live plan view of what is left of the car. */
public final class Dashboard {
	private static final Identifier DIAL = CrumpleZone.id("textures/gui/dial.png");
	private static final float START = Mth.PI * 0.75f;
	private static final float SWEEP = Mth.PI * 1.5f;
	private static final int WHITE = 0xFFF2F2F0;
	private static final int DIM = 0xFF6C7078;
	private static final int RED = 0xFFFF3B2A;
	private static final int AMBER = 0xFFFFA726;
	private static final int GREEN = 0xFF5BD66A;
	private static final int BLUE = 0xFF5AA9FF;

	private static final Map<String, int[]> OUTLINES = new HashMap<>();
	private static float needle;
	private static float shownG;
	private static float peakG;
	private static int hint;
	private static String hinted = "";
	private static long lastFrame;

	private Dashboard() {
	}

	static void tick() {
		LocalPlayer me = Minecraft.getInstance().player;
		ClientCar car = me == null ? null : CarCamera.car(me);
		if (car == null) {
			hinted = "";
			return;
		}
		if (hint > 0) {
			hint--;
		}
		if (hinted.isEmpty()) {
			hinted = car.model.spec().id;
			hint = 200;
		}
		float g = car.status().g;
		if (g > peakG || g > 8 && g > shownG) {
			peakG = g;
			shownG = g;
		} else {
			shownG *= 0.985f;
			peakG = shownG < 1 ? 0 : peakG;
		}
	}

	static void render(GuiGraphics g, DeltaTracker delta) {
		Minecraft mc = Minecraft.getInstance();
		if (mc.options.hideGui || mc.player == null) {
			return;
		}
		ClientCar car = CarCamera.car(mc.player);
		if (car == null) {
			return;
		}
		CarStatus s = car.status();
		VehicleSpec spec = car.model.spec();
		int cx = g.guiWidth() - 58;
		int cy = g.guiHeight() - 58;
		long now = System.nanoTime();
		float dt = Math.min(0.1f, (now - lastFrame) / 1e9f);
		lastFrame = now;
		needle += ((s.running ? s.rpm : 0) - needle) * Math.min(1, dt * 18);
		dial(g, mc.font, cx, cy, s, spec, car);
		plan(g, car, cx - 88, cy);
		lamps(g, mc.font, cx, cy, s);
		if (peakG > 12 && shownG > 3) {
			String t = String.format(java.util.Locale.ROOT, "%.0f g", peakG);
			int a = Mth.clamp((int) (shownG / peakG * 400), 0, 255);
			if (a > 8) {
				g.drawString(mc.font, t, cx - 88 - mc.font.width(t) / 2, cy - 58, a << 24 | (peakG > 45 ? 0xFF3B2A : 0xFFA726));
			}
		}
		if (hint > 0) {
			hints(g, mc, hint);
		}
	}

	private static void dial(GuiGraphics g, Font font, int cx, int cy, CarStatus s, VehicleSpec spec, ClientCar car) {
		g.blit(RenderPipelines.GUI_TEXTURED, DIAL, cx - 48, cy - 48, 0, 0, 96, 96, 96, 96);
		int top = (int) Math.ceil(spec.redline / 1000 + 0.35);
		Matrix3x2fStack m = g.pose();
		for (int i = 0; i <= top * 4; i++) {
			float f = i / (top * 4f);
			boolean major = i % 4 == 0;
			boolean red = f * top * 1000 >= spec.redline - 60;
			tick(g, cx, cy, START + SWEEP * f, major ? 33 : 37, 41, major ? 1.6f : 0.8f, red ? RED : major ? WHITE : DIM);
			if (major) {
				float a = START + SWEEP * f;
				m.pushMatrix();
				m.translate(cx + Mth.cos(a) * 27, cy + Mth.sin(a) * 27);
				m.scale(0.6f, 0.6f);
				String n = Integer.toString(i / 4);
				g.drawString(font, n, -font.width(n) / 2, -4, red ? RED : WHITE, false);
				m.popMatrix();
			}
		}
		float f = Mth.clamp(needle / (top * 1000), 0, 1.02f);
		tick(g, cx, cy, START + SWEEP * f, 13, 40, 2.0f, RED);

		String gear = s.gear < 0 ? "R" : s.gear == 0 ? "N" : (s.manual ? "M" : "D") + s.gear;
		m.pushMatrix();
		m.translate(cx, cy - 9);
		m.scale(1.0f, 1.0f);
		g.drawString(font, gear, -font.width(gear) / 2, 0, s.manual ? AMBER : 0xFFB8C0CC, false);
		m.popMatrix();
		boolean mph = Config.get().milesPerHour;
		String speed = Long.toString(Math.round(car.velocity.length() / Math.max(0.05f, s.pace) * (mph ? 2.23694 : 3.6)));
		m.pushMatrix();
		m.translate(cx, cy + 13);
		m.scale(1.9f, 1.9f);
		g.drawString(font, speed, -font.width(speed) / 2, 0, WHITE, false);
		m.popMatrix();
		m.pushMatrix();
		m.translate(cx, cy + 31);
		m.scale(0.6f, 0.6f);
		String unit = mph ? "mph" : "km/h";
		g.drawString(font, unit, -font.width(unit) / 2, 0, DIM, false);
		m.popMatrix();
	}

	/** A short bar pointing away from the centre. */
	private static void tick(GuiGraphics g, float cx, float cy, float angle, float from, float to, float width, int argb) {
		Matrix3x2fStack m = g.pose();
		m.pushMatrix();
		m.translate(cx, cy);
		m.rotate(angle);
		m.translate(from, -width / 2);
		m.scale((to - from) / 16, width / 16);
		g.fill(0, 0, 16, 16, argb);
		m.popMatrix();
	}

	private static void line(GuiGraphics g, float x0, float y0, float x1, float y1, float width, int argb) {
		float dx = x1 - x0;
		float dy = y1 - y0;
		float l = Mth.sqrt(dx * dx + dy * dy);
		if (l > 0.05f) {
			tick(g, x0, y0, (float) Math.atan2(dy, dx), 0, l, width, argb);
		}
	}

	private static int mix(int a, int b, float k) {
		k = Mth.clamp(k, 0, 1);
		int r = (int) ((a >> 16 & 255) * (1 - k) + (b >> 16 & 255) * k);
		int gr = (int) ((a >> 8 & 255) * (1 - k) + (b >> 8 & 255) * k);
		int bl = (int) ((a & 255) * (1 - k) + (b & 255) * k);
		return 0xFF000000 | r << 16 | gr << 8 | bl;
	}

	/** Edges of the skin that can be seen from above, as node pairs. */
	private static int[] outline(ClientCar car) {
		return OUTLINES.computeIfAbsent(car.model.spec().id, k -> {
			Lattice l = car.lattice;
			Set<Long> seen = new HashSet<>();
			List<Integer> out = new ArrayList<>();
			for (int t = 0; t < l.tris; t++) {
				int a = l.tri[t * 3];
				int b = l.tri[t * 3 + 1];
				int c = l.tri[t * 3 + 2];
				double ux = l.x[b] - l.x[a];
				double uy = l.y[b] - l.y[a];
				double uz = l.z[b] - l.z[a];
				double vx = l.x[c] - l.x[a];
				double vy = l.y[c] - l.y[a];
				double vz = l.z[c] - l.z[a];
				double nx = uy * vz - uz * vy;
				double ny = uz * vx - ux * vz;
				double nz = ux * vy - uy * vx;
				if (Math.abs(ny) < 0.35 * Math.sqrt(nx * nx + ny * ny + nz * nz) || (l.y[a] + l.y[b] + l.y[c]) / 3 < 0.45) {
					continue;
				}
				int[] e = {a, b, b, c, c, a};
				for (int i = 0; i < 6; i += 2) {
					if (seen.add((long) Math.min(e[i], e[i + 1]) << 32 | Math.max(e[i], e[i + 1]))) {
						out.add(e[i]);
						out.add(e[i + 1]);
					}
				}
			}
			return out.stream().mapToInt(Integer::intValue).toArray();
		});
	}

	private static void plan(GuiGraphics g, ClientCar car, int cx, int cy) {
		Lattice l = car.lattice;
		CarStatus s = car.status();
		VehicleSpec spec = car.model.spec();
		float k = (float) (74 / (spec.zFront - spec.zRear));
		float mid = (float) (spec.zFront + spec.zRear) / 2;
		g.fill(cx - 26, cy - 46, cx + 26, cy + 46, 0x50101216);
		for (int w = 0; w < l.wheels.length; w++) {
			int h = l.wheels[w].hub;
			boolean on = s.wheel(w, CarStatus.PRESENT) && car.nodeOn[h] && !s.wheel(w, CarStatus.DETACHED);
			boolean flat = s.wheel(w, CarStatus.FLAT);
			float x = cx - (on ? car.x[h] : (float) l.x[h]) * k;
			float y = cy - ((on ? car.z[h] : (float) l.z[h]) - mid) * k;
			float turn = on && l.wheels[w].front ? -s.steerAngle : 0;
			float r = (float) l.wheels[w].radius * k;
			float ux = Mth.sin(turn);
			float uy = Mth.cos(turn);
			line(g, x - ux * r, y - uy * r, x + ux * r, y + uy * r, 4, !on ? 0x90FF3B2A : flat ? AMBER : 0xFF8A919C);
		}
		int[] e = outline(car);
		for (int i = 0; i < e.length; i += 2) {
			int a = e[i];
			int b = e[i + 1];
			if (!car.nodeOn[a] || !car.nodeOn[b]) {
				continue;
			}
			float dx = car.x[a] - car.x[b];
			float dy = car.y[a] - car.y[b];
			float dz = car.z[a] - car.z[b];
			double rx = l.x[a] - l.x[b];
			double ry = l.y[a] - l.y[b];
			double rz = l.z[a] - l.z[b];
			float strain = (float) Math.abs(Math.sqrt(dx * dx + dy * dy + dz * dz) / Math.max(0.05, Math.sqrt(rx * rx + ry * ry + rz * rz)) - 1);
			int c = strain < 0.12f ? mix(0xD8DCE2, 0xFFD23A, (strain - 0.015f) / 0.105f) : mix(0xFFD23A, 0xFF2E1E, (strain - 0.12f) / 0.25f);
			line(g, cx - car.x[a] * k, cy - (car.z[a] - mid) * k, cx - car.x[b] * k, cy - (car.z[b] - mid) * k, 0.8f, c);
		}
		int ey = cy - Math.round(((float) spec.engineZ - mid) * k);
		int ec = s.fire > 0.05f ? (car.blink / 4 % 2 == 0 ? RED : AMBER) : s.dead ? RED : mix(0xFF3B2A, 0x5BD66A, s.health * 1.2f - 0.2f);
		g.fill(cx - 4, ey - 4, cx + 4, ey + 4, 0xC0000000);
		g.fill(cx - 3, ey - 3, cx + 3, ey + 3, ec);
	}

	private static void lamps(GuiGraphics g, Font font, int cx, int cy, CarStatus s) {
		List<Object[]> on = new ArrayList<>();
		boolean blink = System.nanoTime() / 300_000_000L % 2 == 0;
		if (s.lights) {
			on.add(new Object[] {"lights", BLUE});
		}
		if (s.handbrake) {
			on.add(new Object[] {"brake", RED});
		}
		if (!s.assists) {
			on.add(new Object[] {"assists_off", AMBER});
		}
		if (s.hazards && blink) {
			on.add(new Object[] {"hazards", GREEN});
		}
		if (s.dead) {
			on.add(new Object[] {"engine_dead", RED});
		} else if (s.health < 0.6f) {
			on.add(new Object[] {"engine", AMBER});
		}
		if (s.temperature > 112) {
			on.add(new Object[] {"hot", RED});
		}
		if (s.fuelLeak > 0.05f) {
			on.add(new Object[] {"leak", AMBER});
		}
		if (s.fire > 0.05f && blink) {
			on.add(new Object[] {"fire", RED});
		}
		int y = cy - 52 - on.size() * 9;
		Matrix3x2fStack m = g.pose();
		for (Object[] o : on) {
			Component t = Component.translatable("hud.crumplezone." + o[0]);
			m.pushMatrix();
			m.translate(cx + 48, y);
			m.scale(0.75f, 0.75f);
			g.drawString(font, t, -font.width(t), 0, (int) o[1]);
			m.popMatrix();
			y += 9;
		}
	}

	private static void hints(GuiGraphics g, Minecraft mc, int left) {
		int a = Mth.clamp(left * 8, 0, 255);
		if (a < 10) {
			return;
		}
		Component[] lines = {
				Component.literal(CarCamera.car(mc.player).model.spec().name),
				Component.translatable("hint.crumplezone.drive", mc.options.keyUp.getTranslatedKeyMessage(), mc.options.keyLeft.getTranslatedKeyMessage(), mc.options.keyDown.getTranslatedKeyMessage(), mc.options.keyRight.getTranslatedKeyMessage(),
						mc.options.keyJump.getTranslatedKeyMessage()),
				Component.translatable("hint.crumplezone.more", mc.options.keyTogglePerspective.getTranslatedKeyMessage(), Controls.name(Payloads.Action.Kind.RECOVER), Controls.name(Payloads.Action.Kind.LIGHTS)),
		};
		int y = g.guiHeight() - 100;
		for (int i = 0; i < lines.length; i++) {
			g.drawString(mc.font, lines[i], (g.guiWidth() - mc.font.width(lines[i])) / 2, y + i * 11, a << 24 | (i == 0 ? 0xFFFFFF : 0xC8CCD2));
		}
	}

	static boolean skeletonShown() {
		return CarRenderer.skeleton > 0;
	}
}
