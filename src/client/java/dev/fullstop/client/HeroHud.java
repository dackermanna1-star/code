package dev.fullstop.client;

import dev.fullstop.Anim;
import dev.fullstop.FullStop;
import dev.fullstop.Hero;
import dev.fullstop.HeroServer;
import dev.fullstop.ModSounds;
import dev.fullstop.Move;
import dev.fullstop.Net;
import dev.fullstop.TimeStop;
import dev.fullstop.client.anim.HeroAnims;
import dev.fullstop.client.vfx.CameraFx;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import org.joml.Matrix3x2fStack;

/** Punctuation cooldowns, the charge dot, and title cards that type themselves. */
public final class HeroHud {
	private static final Identifier RING = FullStop.id("textures/gui/ring.png"), BRUSH = FullStop.id("textures/gui/brush.png");
	private static final int TEAL = 0xFF3DF5E0, IVORY = 0xFFF4F0E4, INK = 0xFF0E1228, VIOLET = 0xFF8A5CFF;
	private static final int ICON = 22, GAP = 5;

	private static final int[] LEFT = new int[Move.ALL.length], TOTAL = new int[Move.ALL.length], READY = new int[Move.ALL.length], DENIED = new int[Move.ALL.length];
	private static float shown;
	private static String title = "", line = "";
	private static int cardAge = 1000, cardLife = 60;

	private HeroHud() {
	}

	static void init() {
		HudElementRegistry.attachElementBefore(VanillaHudElements.CHAT, FullStop.id("hero"), HeroHud::render);
		// the cinematic belongs to the hero, not the hotbar
		for (Identifier id : new Identifier[]{VanillaHudElements.CROSSHAIR, VanillaHudElements.HOTBAR, VanillaHudElements.ARMOR_BAR, VanillaHudElements.HEALTH_BAR, VanillaHudElements.FOOD_BAR,
			VanillaHudElements.AIR_BAR, VanillaHudElements.INFO_BAR, VanillaHudElements.EXPERIENCE_LEVEL, VanillaHudElements.HELD_ITEM_TOOLTIP, VanillaHudElements.STATUS_EFFECTS}) {
			HudElementRegistry.replaceElement(id, old -> (g, d) -> {
				if (!CameraFx.cinematic(d.getGameTimeDeltaPartialTick(false))) old.render(g, d);
			});
		}
	}

	static void reset() {
		java.util.Arrays.fill(LEFT, 0);
		cardAge = 1000;
		shown = 0;
	}

	static void cooldown(Net.Cooldown c) {
		if (Move.byOrdinal(c.move()) == null) return;
		LEFT[c.move()] = c.ticks();
		TOTAL[c.move()] = Math.max(1, c.ticks());
	}

	static int remaining(Move m) {
		return LEFT[m.ordinal()];
	}

	static void denied(Move m) {
		DENIED[m.ordinal()] = 8;
	}

	static void notice(String key) {
		Minecraft.getInstance().gui.setOverlayMessage(Component.translatable(key), false);
	}

	// ------------------------------------------------------------------ title cards
	public static void card(Move m) {
		show(I18n.get("move.fullstop." + m.id), I18n.get("move.fullstop." + m.id + ".line"), m == Move.END_OF_STORY ? 74 : 46);
	}

	public static void intro() {
		show(I18n.get("title.fullstop.intro"), I18n.get("title.fullstop.intro.line"), 90);
	}

	public static void sentenceOver() {
		if (Minecraft.getInstance().player != null && Hero.is(Minecraft.getInstance().player)) show(I18n.get("title.fullstop.boss"), I18n.get("title.fullstop.boss.line"), 100);
	}

	private static void show(String t, String l, int life) {
		title = t;
		line = l;
		cardAge = 0;
		cardLife = life;
	}

	public static void tick() {
		Minecraft mc = Minecraft.getInstance();
		boolean hero = Hero.is(mc.player);
		shown += ((hero ? 1 : 0) - shown) * 0.2F;
		for (int i = 0; i < LEFT.length; i++) {
			if (READY[i] > 0) READY[i]--;
			if (DENIED[i] > 0) DENIED[i]--;
			if (LEFT[i] > 0 && --LEFT[i] == 0) {
				READY[i] = 10;
				if (hero && TOTAL[i] > 100) Sounds.ui(ModSounds.UI_READY, 1, 0.35F);
			}
		}
		if (cardAge < 1000) {
			cardAge++;
			int typed = typed(cardAge);
			if (typed <= line.length() && typed > typed(cardAge - 1) && typed > 0 && line.charAt(typed - 1) != ' ') Sounds.ui(ModSounds.UI_TYPE, 0.95F + 0.1F * mc.level.random.nextFloat(), 0.22F);
		}
	}

	private static int typed(float age) {
		return (int) ((age - 5) * 1.5F);
	}

	// ----------------------------------------------------------------------- drawing
	private static void render(GuiGraphics g, DeltaTracker delta) {
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null || mc.options.hideGui || mc.player.isSpectator()) return;
		float pt = delta.getGameTimeDeltaPartialTick(false);
		boolean cinematic = CameraFx.cinematic(pt);
		if (shown > 0.02F && !cinematic) {
			moves(g, mc.font, pt);
			charge(g, pt);
		}
		if (cardAge < cardLife + 14) drawCard(g, mc.font, pt, cinematic);
		TimeStop.Zone z = TimeStop.client;
		if (z != null && z.left > 0) {
			int w = 120, x = (g.guiWidth() - w) / 2, y = g.guiHeight() - (narrow(g) ? 88 : 66);
			float k = Mth.clamp((z.left - pt) / TimeStop.DURATION, 0, 1);
			g.fill(x - 1, y - 1, x + w + 1, y + 3, ARGB.color(170, INK));
			g.fill(x, y, x + (int) (w * k), y + 2, k < 0.2F ? VIOLET : TEAL);
		}
	}

	private static void moves(GuiGraphics g, Font font, float pt) {
		int x0 = 10;
		// on narrow windows, sit above the hotbar instead of on it
		int y = g.guiHeight() - (narrow(g) ? 78 : 40);
		HeroAnims.Track track = HeroAnims.of(Minecraft.getInstance().player.getId());
		for (Move m : Move.ALL) {
			int i = m.ordinal();
			float slide = Mth.clamp(shown * 1.6F - i * 0.1F, 0, 1);
			float x = x0 + i * (ICON + GAP) - (1 - slide) * 60;
			if (DENIED[i] > 0) x += Mth.sin((DENIED[i] - pt) * 2.6F) * 2;
			float k = LEFT[i] <= 0 ? 1 : 1 - Mth.clamp((LEFT[i] - pt) / TOTAL[i], 0, 1);
			boolean ready = LEFT[i] <= 0, on = track != null && active(m, track.anim);
			float pop = READY[i] > 0 ? 1 + 0.28F * (READY[i] - pt) / 10 : on ? 1.12F : 1;
			Matrix3x2fStack pose = g.pose();
			pose.pushMatrix();
			pose.translate(x + ICON / 2F, y + ICON / 2F);
			pose.scale(pop);
			pose.translate(-ICON / 2F, -ICON / 2F);
			int a = (int) (slide * 255);
			ring(g, 0, 0, ICON, 1, ARGB.color((int) (a * 0.35F), 0x0E1228));
			ring(g, 0, 0, ICON, k, ARGB.color(a, DENIED[i] > 0 ? 0xFF5C7A : on ? 0x8A5CFF : ready ? 0x3DF5E0 : 0x7F8FA8));
			int s = 14, o = (ICON - s) / 2;
			g.blit(RenderPipelines.GUI_TEXTURED, FullStop.id("textures/gui/glyph/" + m.id + ".png"), o, o, 0, 0, s, s, 128, 128, 128, 128, ARGB.color(ready ? a : a / 3, 0xF4F0E4));
			pose.popMatrix();
			if (slide > 0.9F) {
				String key = HeroInput.MOVES[i].getTranslatedKeyMessage().getString();
				if (key.length() > 4) key = key.substring(0, 4);
				pose.pushMatrix();
				pose.translate(x + ICON / 2F, y + ICON + 2);
				pose.scale(0.75F);
				g.drawString(font, key, -font.width(key) / 2, 0, ready ? IVORY : 0xFF8A93A6, true);
				pose.popMatrix();
			}
		}
	}

	private static boolean narrow(GuiGraphics g) {
		return 10 + Move.ALL.length * (ICON + GAP) > g.guiWidth() / 2 - 96;
	}

	private static boolean active(Move m, Anim a) {
		return switch (m) {
			case PERIOD -> a == Anim.CHARGE;
			case ELLIPSIS -> a == Anim.BARRAGE;
			case COMMA -> TimeStop.client != null;
			case EXCLAMATION -> a == Anim.LEAP || a == Anim.DIVE;
			default -> false;
		};
	}

	/** Radial fill, 32 frames baked into one sheet. */
	private static void ring(GuiGraphics g, int x, int y, int size, float k, int color) {
		int f = Mth.clamp(Math.round(k * 31), 0, 31);
		g.blit(RenderPipelines.GUI_TEXTURED, RING, x, y, f % 8 * 64, f / 8 * 64, size, size, 64, 64, 512, 256, color);
	}

	private static void charge(GuiGraphics g, float pt) {
		HeroAnims.Track t = HeroAnims.of(Minecraft.getInstance().player.getId());
		if (t == null || t.anim != Anim.CHARGE) return;
		float k = Mth.clamp(t.time(pt) / HeroServer.FULL_CHARGE, 0, 1);
		boolean full = k >= 1;
		float s = 30 + (full ? 2 * Mth.sin(t.time(pt) * 1.4F) : 0);
		Matrix3x2fStack pose = g.pose();
		pose.pushMatrix();
		pose.translate(g.guiWidth() / 2F, g.guiHeight() / 2F);
		pose.scale(s / 30);
		pose.translate(-15, -15);
		ring(g, 0, 0, 30, 1, 0x500E1228);
		ring(g, 0, 0, 30, k, full ? VIOLET : TEAL);
		pose.popMatrix();
		for (int i = 0; i < 3; i++) {
			boolean lit = k >= new float[]{16, 38, 60}[i] / 60;
			int x = g.guiWidth() / 2 - 9 + i * 8, y = g.guiHeight() / 2 + 20;
			g.fill(x, y, x + 3, y + 3, lit ? IVORY : 0x70F4F0E4);
		}
	}

	private static void drawCard(GuiGraphics g, Font font, float pt, boolean cinematic) {
		float t = cardAge + pt, in = Mth.clamp(t / 6, 0, 1), out = Mth.clamp((t - cardLife) / 12, 0, 1);
		in = 1 - (1 - in) * (1 - in) * (1 - in);
		int a = (int) (255 * (1 - out));
		if (a < 8) return;
		float x = 14, y = g.guiHeight() * (cinematic ? 0.70F : 0.24F);
		int w = 210, h = 30, shownW = Math.max(1, (int) (w * in));
		Matrix3x2fStack pose = g.pose();
		pose.pushMatrix();
		pose.translate(x + out * 24, y);
		pose.rotate(-0.035F);
		g.blit(RenderPipelines.GUI_TEXTURED, BRUSH, -8, -7, 0, 0, shownW, h, (int) (512F * shownW / w), 64, 512, 64, ARGB.color((int) (a * 0.92F), 0x0E1228));
		if (t > 2) {
			pose.pushMatrix();
			pose.scale(1.7F);
			g.drawString(font, title, 3, 0, ARGB.color(a, 0xF4F0E4), false);
			pose.popMatrix();
		}
		int n = Mth.clamp(typed(t), 0, line.length());
		String typed = line.substring(0, n) + (n < line.length() && (int) t % 4 < 2 ? "_" : "");
		g.drawString(font, typed, 6, 27, ARGB.color(a, 0x3DF5E0), true);
		pose.popMatrix();
	}
}
