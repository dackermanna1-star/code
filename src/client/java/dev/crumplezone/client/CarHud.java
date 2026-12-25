package dev.crumplezone.client;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.Part;
import dev.crumplezone.config.Config;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.net.CarActionPayload.Action;
import dev.crumplezone.net.CarStatus;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;

/** Rev counter, speed, warning lamps and a plan of what is bent. */
final class CarHud {
	private static final Identifier DIAL = CrumpleZone.id("textures/gui/dial.png");
	private static final Identifier ICONS = CrumpleZone.id("textures/gui/icons.png");
	private static final int LEFT = 0, RIGHT = 1, LOW = 2, HIGH = 3, HANDBRAKE = 4, ENGINE = 5, HEAT = 6, ASSISTS = 7, TYRE = 8, FIRE = 9;
	private static final int R = 48;
	/** The scale runs clockwise from lower left to lower right. */
	private static final float START = 140 * Mth.DEG_TO_RAD, SWEEP = 260 * Mth.DEG_TO_RAD;

	private static CarEntity shownFor;
	private static int hints;

	private CarHud() {
	}

	static void tick(Minecraft mc) {
		CarEntity car = mc.player != null && mc.player.getVehicle() instanceof CarEntity c ? c : null;

		if (car != shownFor) {
			hints = car != null && shownFor == null ? 200 : 0;
			shownFor = car;
		} else if (hints > 0) {
			hints--;
		}
	}

	static void render(GuiGraphics g, DeltaTracker delta) {
		Minecraft mc = Minecraft.getInstance();

		if (mc.player == null || !(mc.player.getVehicle() instanceof CarEntity entity) || !(ClientCar.of(entity) instanceof ClientCar car) || car.shown == null) {
			return;
		}

		car.prepare();
		CarStatus s = car.status;
		int cx = g.guiWidth() - R - 10;
		int cy = g.guiHeight() - R - 8;
		dial(g, mc.font, car, s, cx, cy);
		lamps(g, s, car, cx, cy);
		plan(g, car, s, cx - R - 34, cy - 14);

		if (car.timeScale < 1) {
			String text = "\u00d7" + (car.timeScale < 0.1f ? String.format("%.2f", car.timeScale) : String.format("%.1f", car.timeScale));
			Component label = Component.translatable("crumplezone.hud.slow", text);
			g.drawString(mc.font, label, g.guiWidth() - mc.font.width(label) - 8, cy - R - 14, 0xff8fd0ff);
		}

		if (hints > 0 && entity.driver() == mc.player) {
			hints(g, mc);
		}
	}

	private static void dial(GuiGraphics g, Font font, ClientCar car, CarStatus s, int cx, int cy) {
		CarSpec spec = car.model.spec;
		g.blit(RenderPipelines.GUI_TEXTURED, DIAL, cx - R, cy - R, 0, 0, R * 2, R * 2, 256, 256, 256, 256);
		int top = (int) Math.ceil((spec.redline + 600) / 1000);
		boolean lit = s.is(CarStatus.LOW_BEAM);
		int ink = lit ? 0xffbfe6ff : 0xffe8ecef;

		for (int i = 0; i <= top * 4; i++) {
			float rpm = i * 250;
			boolean major = i % 4 == 0;
			float a = START + SWEEP * i / (top * 4);
			int colour = rpm >= spec.redline - 1 ? 0xffff4030 : ink;
			spoke(g, cx, cy, a, major ? R - 11 : R - 7.5f, R - 4, major ? 1.6f : 0.8f, colour);

			if (major) {
				float x = cx + Mth.cos(a) * (R - 17);
				float y = cy + Mth.sin(a) * (R - 17);
				String text = Integer.toString(i / 4);
				g.pose().pushMatrix();
				g.pose().translate(x, y);
				g.pose().scale(0.75f, 0.75f);
				g.drawString(font, text, -font.width(text) / 2, -4, colour, false);
				g.pose().popMatrix();
			}
		}

		float a = START + SWEEP * Mth.clamp(car.rpm / (top * 1000f), 0, 1.02f);
		spoke(g, cx, cy, a, 13, R - 6, 1.9f, 0xffff6a1a);
		String gear = s.gear < 0 ? "R" : s.gear == 0 ? "N" : Integer.toString(s.gear);
		boolean shift = car.rpm > spec.redline * 0.94 && s.is(CarStatus.MANUAL);
		centred(g, font, gear, cx, cy - 11, 2.4f, shift ? 0xffff4030 : 0xffffffff);
		boolean miles = Config.client().speedUnit == 1;
		String speed = Integer.toString(Math.round(Math.abs(car.speed) * (miles ? 2.23694f : 3.6f)));
		centred(g, font, speed, cx, cy + 14, 2, 0xffffffff);
		centred(g, font, miles ? "mph" : "km/h", cx, cy + 31, 0.7f, 0xffaab4bc);

		if (!s.is(CarStatus.MANUAL)) {
			centred(g, font, "A", cx + 13, cy - 10, 0.7f, 0xffaab4bc);
		}
	}

	private static void centred(GuiGraphics g, Font font, String text, float x, float y, float scale, int colour) {
		g.pose().pushMatrix();
		g.pose().translate(x, y);
		g.pose().scale(scale, scale);
		g.pose().translate(-font.width(text) / 2f + 0.5f, 0);
		g.drawString(font, text, 0, 0, colour, false);
		g.pose().popMatrix();
	}

	private static void spoke(GuiGraphics g, float cx, float cy, float angle, float from, float to, float width, int colour) {
		g.pose().pushMatrix();
		g.pose().translate(cx, cy);
		g.pose().rotate(angle);
		// Drawn at eight times the size and scaled down, since rectangles only take whole pixels.
		g.pose().scale(0.125f, 0.125f);
		g.fill(Math.round(from * 8), Math.round(-width * 4), Math.round(to * 8), Math.round(width * 4), colour);
		g.pose().popMatrix();
	}

	private static void icon(GuiGraphics g, int index, int x, int y, int size, int colour) {
		g.blit(RenderPipelines.GUI_TEXTURED, ICONS, x - size / 2, y - size / 2, index * 32, 0, size, size, 32, 32, 320, 32, colour);
	}

	private static void lamps(GuiGraphics g, CarStatus s, ClientCar car, int cx, int cy) {
		boolean blink = car.blinkOn();

		if (blink && s.is(CarStatus.LEFT)) {
			icon(g, LEFT, cx - 14, cy - 21, 9, 0xff38e060);
		}

		if (blink && s.is(CarStatus.RIGHT)) {
			icon(g, RIGHT, cx + 14, cy - 21, 9, 0xff38e060);
		}

		int x = cx - R - 6;
		int y = cy + R - 8;

		if (s.is(CarStatus.LOW_BEAM)) {
			icon(g, s.is(CarStatus.HIGH_BEAM) ? HIGH : LOW, x, y, 11, s.is(CarStatus.HIGH_BEAM) ? 0xff50a0ff : 0xff40e070);
			x -= 13;
		}

		if (s.is(CarStatus.HANDBRAKE)) {
			icon(g, HANDBRAKE, x, y, 11, 0xffff4030);
			x -= 13;
		}

		if (s.health < 0.75f || !s.is(CarStatus.RUNNING)) {
			icon(g, ENGINE, x, y, 11, s.health < 0.25f ? 0xffff4030 : 0xffffb020);
			x -= 13;
		}

		if (s.temperature > 108) {
			icon(g, HEAT, x, y, 11, blink ? 0xffff4030 : 0xff902820);
			x -= 13;
		}

		if (!s.is(CarStatus.ASSISTS)) {
			icon(g, ASSISTS, x, y, 11, 0xffffb020);
			x -= 13;
		}

		if (s.flat[0] || s.flat[1] || s.flat[2] || s.flat[3]) {
			icon(g, TYRE, x, y, 11, 0xffffb020);
			x -= 13;
		}

		if (s.fire > 0) {
			icon(g, FIRE, x, y, 11, blink ? 0xffff5020 : 0xffffb020);
		}
	}

	/** The car from above, each part coloured by how crumpled it is. */
	private static void plan(GuiGraphics g, ClientCar car, CarStatus s, int cx, int cy) {
		var p = car.pose;
		int w = 11;
		box(g, cx - w, cy - 33, cx + w, cy - 29, p.damageOf(Part.BUMPER_F));
		box(g, cx - w + 1, cy - 28, cx + w - 1, cy - 12, p.damageOf(Part.HOOD));
		box(g, cx - 4, cy - 24, cx + 4, cy - 16, 1 - s.health);
		box(g, cx - 7, cy - 11, cx + 7, cy + 13, p.damageOf(Part.SHELL) * 1.4f);

		if (car.model.spec.fourDoors) {
			box(g, cx - w, cy - 11, cx - 8, cy, p.damageOf(Part.DOOR_FL));
			box(g, cx + 8, cy - 11, cx + w, cy, p.damageOf(Part.DOOR_FR));
			box(g, cx - w, cy + 1, cx - 8, cy + 13, p.damageOf(Part.DOOR_RL));
			box(g, cx + 8, cy + 1, cx + w, cy + 13, p.damageOf(Part.DOOR_RR));
		} else {
			box(g, cx - w, cy - 11, cx - 8, cy + 6, p.damageOf(Part.DOOR_FL));
			box(g, cx + 8, cy - 11, cx + w, cy + 6, p.damageOf(Part.DOOR_FR));
		}

		box(g, cx - w + 1, cy + 14, cx + w - 1, cy + 26, p.damageOf(Part.TRUNK));
		box(g, cx - w, cy + 27, cx + w, cy + 31, p.damageOf(Part.BUMPER_R));

		for (int i = 0; i < 4; i++) {
			int x = i % 2 == 0 ? cx - w - 4 : cx + w + 1;
			int y = i < 2 ? cy - 25 : cy + 15;

			if (s.detached[i]) {
				continue;
			}

			int colour = s.flat[i] ? 0xe0ff4030 : ARGB.srgbLerp(Mth.clamp((s.slip[i] - 0.4f) * 1.8f, 0, 1), 0xb0c8d0d6, 0xe0ffb020);
			g.fill(x, y, x + 3, y + 9, colour);
		}
	}

	private static void box(GuiGraphics g, int x0, int y0, int x1, int y1, float damage) {
		float d = Mth.clamp(damage * 1.5f, 0, 1);
		int colour = d < 0.5f ? ARGB.srgbLerp(d * 2, 0x80b8c4cc, 0xd0ffc030) : ARGB.srgbLerp(d * 2 - 1, 0xd0ffc030, 0xe0ff3820);
		g.fill(x0, y0, x1, y1, colour);
	}

	private static void hints(GuiGraphics g, Minecraft mc) {
		Component[] lines = {
				Component.translatable("crumplezone.hint.drive", mc.options.keyUp.getTranslatedKeyMessage(), mc.options.keyDown.getTranslatedKeyMessage(),
						mc.options.keyLeft.getTranslatedKeyMessage(), mc.options.keyRight.getTranslatedKeyMessage(), mc.options.keyJump.getTranslatedKeyMessage()),
				Component.translatable("crumplezone.hint.view", mc.options.keyTogglePerspective.getTranslatedKeyMessage(), CarControls.of(Action.LIGHTS).getTranslatedKeyMessage(),
						CarControls.HORN.getTranslatedKeyMessage(), CarControls.of(Action.SLOW_MOTION).getTranslatedKeyMessage()),
				Component.translatable("crumplezone.hint.recover", CarControls.of(Action.RECOVER).getTranslatedKeyMessage(), mc.options.keyShift.getTranslatedKeyMessage())};
		int alpha = (int) (Math.min(1, hints / 30f) * 255);

		if (alpha < 8) {
			return;
		}

		int y = g.guiHeight() - 12 - lines.length * 11;

		for (Component line : lines) {
			g.drawString(mc.font, line, 8, y, alpha << 24 | 0xffffff);
			y += 11;
		}
	}
}
