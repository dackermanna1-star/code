package dev.ashlar.hud;

import dev.ashlar.anim.Motion;
import dev.ashlar.anim.Spring;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.UiFont;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

/**
 * Nine blocks with thin joints, the information bar above them and the level number.
 *
 * <p>Local coordinates: level at 0–9, information bar at 10–13, slots at 15–35.
 */
final class HotbarView {
	static final int SLOT = 20;
	static final int PITCH = SLOT + 1;
	static final int SLOTS_Y = 15;
	static final int BAR_Y = 10;
	/** Below the slots, so that it cannot be mistaken for an item's durability bar. */
	private static final int MARKER_Y = SLOTS_Y + SLOT + 1;
	private static final int WIDTH = HudPlacements.HOTBAR_WIDTH;
	private static final int OFFHAND_GAP = 6;

	private static final int EXPERIENCE = 0xFF8FD24B;
	private static final int JUMP = 0xFFE8A23C;
	private static final int COOLDOWN = 0xFF7C7F86;

	private final Spring[] raised = new Spring[9];
	private final Spring marker = new Spring(38.0F, -1.0F);
	private final Gauge experience = new Gauge();
	private int lastLevel = -1;
	private long levelUp;

	HotbarView() {
		for (int i = 0; i < this.raised.length; i++) {
			this.raised[i] = new Spring(45.0F);
		}
	}

	void reset() {
		this.experience.reset();
		this.lastLevel = -1;
		this.marker.snap(-1.0F);
	}

	// -------------------------------------------------------------------- slots

	/** Extra room used on the right of the slots, for parts that dock there. */
	static float rightExtra(HudState state, ItemStack offhand, boolean chargeInHotbar) {
		return !state.offhandLeft && !offhand.isEmpty() ? OFFHAND_GAP + SLOT : state.offhandLeft && chargeInHotbar ? 10.0F : 0.0F;
	}

	void drawSlots(Canvas canvas, HudState state, Player player, float partialTick, float charge) {
		int selected = player.getInventory().getSelectedSlot();
		this.drawFaces(canvas, state, selected, !player.getOffhandItem().isEmpty(), charge);
		canvas.flush();

		for (int slot = 0; slot < 9; slot++) {
			this.drawItem(canvas, player, player.getInventory().getItem(slot), slot * PITCH + 2, SLOTS_Y + 2 - this.lift(slot), partialTick, slot + 1);
		}

		if (!player.getOffhandItem().isEmpty()) {
			this.drawItem(canvas, player, player.getOffhandItem(), offhandX(state) + 2, SLOTS_Y + 2, partialTick, 10);
		}
	}

	void drawSample(Canvas canvas, HudState state, ItemStack[] items, int selected) {
		this.drawFaces(canvas, state, selected, true, 1.0F);
		canvas.flush();

		for (int slot = 0; slot < items.length; slot++) {
			this.drawItem(canvas, null, items[slot], slot * PITCH + 2, SLOTS_Y + 2 - this.lift(slot), 0.0F, slot + 1);
		}
	}

	private void drawFaces(Canvas canvas, HudState state, int selected, boolean offhand, float charge) {
		Palette palette = Palette.get();

		if (this.marker.get() < 0.0F) {
			this.marker.snap(selected);
		}

		for (int slot = 0; slot < 9; slot++) {
			float amount = this.raised[slot].towards(slot == selected ? 1.0F : 0.0F);
			this.drawFace(canvas, slot * PITCH, SLOTS_Y - this.lift(slot), amount);
		}

		// The marker travels between slots, which makes scrolling direction and distance visible.
		float position = this.marker.towards(selected) * PITCH;
		canvas.rect(position, MARKER_Y, SLOT, 2.0F, palette.accent);
		canvas.rect(position, MARKER_Y, SLOT, 1.0F, Colors.shade(palette.accent, 0.28F));

		if (offhand) {
			this.drawFace(canvas, offhandX(state), SLOTS_Y, 0.0F);
		}

		if (charge < 1.0F) {
			int x = state.offhandLeft ? WIDTH + OFFHAND_GAP : -OFFHAND_GAP - 3;
			float filled = SLOT * charge;
			canvas.rect(x, SLOTS_Y, 3.0F, SLOT, palette.hudTrack);
			canvas.rect(x, SLOTS_Y + SLOT - filled, 3.0F, filled, palette.hudText);
		}
	}

	private void drawFace(Canvas canvas, float x, float y, float amount) {
		Palette palette = Palette.get();
		canvas.face(x, y, SLOT, SLOT, Radius.CONTROL, Colors.mix(palette.hudFace, palette.hudFaceSelected, amount),
				Colors.mix(palette.hudEdge, Colors.withAlpha(Colors.WHITE, 0.34F), amount), 0x30000000);
	}

	/** The selected block rises by one pixel. */
	private float lift(int slot) {
		return Math.round(this.raised[slot].get() * 4.0F) / 4.0F;
	}

	private static int offhandX(HudState state) {
		return state.offhandLeft ? -OFFHAND_GAP - SLOT : WIDTH + OFFHAND_GAP;
	}

	private void drawItem(Canvas canvas, Player player, ItemStack stack, int x, float y, float partialTick, int seed) {
		if (stack.isEmpty()) {
			return;
		}

		GuiGraphics graphics = canvas.graphics();
		float pop = stack.getPopTime() - partialTick;
		graphics.pose().pushMatrix();
		graphics.pose().translate(x, y);

		if (pop > 0.0F && !Motion.reduced()) {
			float squash = 1.0F + pop / 5.0F;
			graphics.pose().translate(8.0F, 12.0F);
			graphics.pose().scale(1.0F / squash, (squash + 1.0F) / 2.0F);
			graphics.pose().translate(-8.0F, -12.0F);
		}

		if (player != null) {
			graphics.renderItem(player, stack, 0, 0, seed);
		} else {
			graphics.renderItem(stack, 0, 0, seed);
		}

		graphics.renderItemDecorations(Minecraft.getInstance().font, stack, 0, 0);
		graphics.pose().popMatrix();
	}

	// ---------------------------------------------------------- information bar

	void drawExperience(Canvas canvas, float progress, int level, long now) {
		if (level != this.lastLevel) {
			if (this.lastLevel >= 0 && level > this.lastLevel) {
				this.levelUp = now;
			}

			this.lastLevel = level;
			this.experience.reset();
		}

		this.experience.update(progress * 100.0F);
		track(canvas);
		fill(canvas, this.experience.settled() / 100.0F, progress, Colors.shade(EXPERIENCE, 0.55F));
		fill(canvas, 0.0F, this.experience.settled() / 100.0F, EXPERIENCE);

		float flash = this.levelFlash(now);

		if (flash > 0.0F) {
			canvas.rect(0.0F, BAR_Y, WIDTH, 3.0F, Colors.withAlpha(Colors.WHITE, 0.7F * flash));
		}
	}

	private float levelFlash(long now) {
		return Motion.reduced() ? 0.0F : Math.max(0.0F, 1.0F - (now - this.levelUp) / 1_000_000.0F / Motion.scaled(700.0F));
	}

	void drawJump(Canvas canvas, LocalPlayer player) {
		track(canvas);

		if (player.jumpableVehicle() != null && player.jumpableVehicle().getJumpCooldown() > 0) {
			fill(canvas, 0.0F, 1.0F, COOLDOWN);
		} else {
			fill(canvas, 0.0F, player.getJumpRidingScale(), JUMP);
		}
	}

	/** The groove for the locator bar; the game draws its markers on top. */
	void drawLocator(Canvas canvas) {
		track(canvas);
		canvas.rect(WIDTH / 2.0F - 0.5F, BAR_Y, 1.0F, 3.0F, Palette.get().hudTextMuted);
	}

	void drawLevel(Canvas canvas, int level, long now) {
		String text = Integer.toString(level);
		int x = (WIDTH - canvas.width(text, UiFont.Role.BODY)) / 2;
		int color = Colors.mix(0xFFA9E564, Colors.WHITE, this.levelFlash(now));
		canvas.outlinedText(text, UiFont.Role.BODY, x, 1, color);
	}

	private static void track(Canvas canvas) {
		canvas.rect(0.0F, BAR_Y, WIDTH, 3.0F, Palette.get().hudTrack);
		canvas.rect(0.0F, BAR_Y + 2, WIDTH, 1.0F, Palette.get().hudEdge);
	}

	private static void fill(Canvas canvas, float from, float to, int color) {
		float start = WIDTH * from;
		float width = WIDTH * (to - from);
		canvas.rect(start, BAR_Y, width, 3.0F, color);
		canvas.rect(start, BAR_Y, width, 1.0F, Colors.shade(color, 0.25F));
		canvas.rect(start, BAR_Y + 2, width, 1.0F, Colors.shade(color, -0.25F));
	}
}
