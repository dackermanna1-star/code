package dev.ashlar.hud;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.hud.HudPlacements.Frame;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class HudPlacementsTest {
	/** Window sizes from the smallest supported one to ultrawide. */
	private static final int[][] WINDOWS = {{320, 240}, {854, 480}, {1280, 800}, {1440, 900}, {1920, 1080}, {2560, 1600}, {3440, 1440}, {3840, 2160}, {5120, 1440}};

	@AfterEach
	void restoreDefaults() {
		HudPlacements.resetAll();
		AshlarConfig.HUD_SCALE.reset();
	}

	/** Every GUI scale the game offers for a window: at least 320×240 GUI pixels have to fit. */
	private static List<Frame> frames() {
		List<Frame> frames = new ArrayList<>();

		for (int[] window : WINDOWS) {
			for (int scale = 1; scale == 1 || window[0] / scale >= 320 && window[1] / scale >= 240; scale++) {
				frames.add(new Frame((float) Math.ceil(window[0] / (double) scale), (float) Math.ceil(window[1] / (double) scale), scale, true, 0.0F, 0.0F));
			}
		}

		return frames;
	}

	private static float[] size(HudPart part) {
		return switch (part) {
			case HOTBAR -> new float[] {HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT};
			case HEALTH, HUNGER -> new float[] {HudPlacements.VITALS_WIDTH, HudPlacements.VITALS_HEIGHT};
			case ITEM_NAME -> new float[] {90, 14};
			case EFFECTS -> new float[] {46, 62};
			case EQUIPMENT -> new float[] {84, 20};
			case SCOREBOARD -> new float[] {70, 110};
			case BOSS_BARS -> new float[] {182, 19};
		};
	}

	private static Bounds resolve(HudPart part, Frame frame) {
		float[] size = size(part);
		return HudPlacements.resolve(part, frame, size[0], size[1]);
	}

	private static void assertOnScreen(HudPart part, Frame frame) {
		Bounds bounds = resolve(part, frame);
		String where = part + " in " + frame + ": " + bounds.x + ", " + bounds.y;
		assertTrue(bounds.x >= 0.0F && bounds.y >= 0.0F, where);

		if (bounds.width * bounds.scale <= frame.width() && bounds.height * bounds.scale <= frame.height()) {
			assertTrue(bounds.right() <= frame.width() + 0.51F && bounds.bottom() <= frame.height() + 0.51F, where);
		}
	}

	@Test
	void defaultLayoutFitsEveryWindow() {
		for (int hudScale : new int[] {50, 100, 150, 200}) {
			AshlarConfig.HUD_SCALE.set(hudScale);

			for (Frame frame : frames()) {
				for (HudPart part : HudPart.values()) {
					assertOnScreen(part, frame);
				}
			}
		}
	}

	@Test
	void healthAndHungerNeverTouchTheHotbarSlotsOrEachOther() {
		for (Frame frame : frames()) {
			Bounds hotbar = resolve(HudPart.HOTBAR, frame);
			float slotsTop = hotbar.y + HotbarView.SLOTS_Y * hotbar.scale;
			float healthRight = resolve(HudPart.HEALTH, frame).right();
			assertTrue(resolve(HudPart.HEALTH, frame).bottom() <= slotsTop, "health covers slots in " + frame);
			assertTrue(resolve(HudPart.HUNGER, frame).bottom() <= slotsTop, "hunger covers slots in " + frame);
			assertTrue(healthRight < resolve(HudPart.HUNGER, frame).x, "bars overlap in " + frame);
		}
	}

	@Test
	void scalesAlwaysHitWholeScreenPixels() {
		for (int guiScale = 1; guiScale <= 8; guiScale++) {
			for (float wish = 0.5F; wish <= 2.0F; wish += 0.05F) {
				float pixels = HudPlacements.snapScale(wish, guiScale) * guiScale;
				assertEquals(Math.round(pixels), pixels, 0.0001F);
				assertTrue(pixels >= 1.0F);
			}
		}
	}

	@Test
	void movedPartsKeepTheirCornerWhenTheWindowChanges() {
		Frame small = new Frame(427, 240, 2, true, 0.0F, 0.0F);
		Frame large = new Frame(960, 540, 2, true, 0.0F, 0.0F);
		Bounds bounds = resolve(HudPart.EFFECTS, small);
		float fromRight = 10.0F;
		float fromBottom = 20.0F;
		float width = bounds.width * bounds.scale;
		float height = bounds.height * bounds.scale;
		HudPlacements.moveTo(HudPart.EFFECTS, small, small.width() - width - fromRight, small.height() - height - fromBottom);
		assertEquals(Anchor.BOTTOM_RIGHT, HudPlacements.get(HudPart.EFFECTS).anchor());

		Bounds moved = resolve(HudPart.EFFECTS, large);
		assertEquals(fromRight, large.width() - moved.right(), 0.5F);
		assertEquals(fromBottom, large.height() - moved.bottom(), 0.5F);
	}

	@Test
	void partsCannotBeLostOffScreen() {
		Frame frame = new Frame(640, 360, 3, true, 0.0F, 0.0F);

		for (HudPart part : HudPart.values()) {
			resolve(part, frame);
			HudPlacements.moveTo(part, frame, 99_999.0F, -99_999.0F);
			frames().forEach(other -> assertOnScreen(part, other));
		}
	}

	@Test
	void resetRestoresTheDefault() {
		HudPlacements.setVisible(HudPart.HOTBAR, false);
		HudPlacements.setScale(HudPart.HOTBAR, 1.5F);
		assertFalse(HudPlacements.get(HudPart.HOTBAR).isDefault());
		HudPlacements.reset(HudPart.HOTBAR);
		assertTrue(HudPlacements.get(HudPart.HOTBAR).isDefault());
		assertNull(HudPlacements.get(HudPart.HOTBAR).anchor());
	}
}
