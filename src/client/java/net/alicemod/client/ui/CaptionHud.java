package net.alicemod.client.ui;

import net.alicemod.client.AliceAnimator;
import net.alicemod.client.AliceKeys;
import net.alicemod.client.ClientConfig;
import net.alicemod.client.speech.SpeechPlayback;
import net.alicemod.entity.AliceEntity;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.DeathScreen;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** What she says in passing, as a quiet caption above the hotbar. Points to her when she is out of view. */
public final class CaptionHud {
	public static final CaptionHud INSTANCE = new CaptionHud();
	private static final int MAX_WIDTH = 220;

	private @Nullable AliceEntity speaker;
	private boolean invites;
	private @Nullable SpeechText text;
	/** When she went out of sight in mid-sentence, for instance because the player died. 0 while she is there. */
	private long lostAt;

	private CaptionHud() {
	}

	public void show(AliceEntity speaker, boolean invites) {
		this.speaker = speaker;
		this.invites = invites;
		this.text = null;
		this.lostAt = 0L;
	}

	public void clear() {
		this.speaker = null;
	}

	/** What is being shown right now, or an empty string. */
	public String current() {
		SpeechPlayback speech = this.speaker == null ? null : AliceAnimator.of(this.speaker).speech();
		return speech == null || !speech.isAmbient() ? "" : speech.text();
	}

	/** Whether what she said was meant to be answered. */
	public boolean isInviting() {
		return this.speaker != null && this.invites;
	}

	public void render(GuiGraphics graphics, DeltaTracker delta) {
		Minecraft minecraft = Minecraft.getInstance();
		if (this.speaker == null || minecraft.player == null || minecraft.options.hideGui) {
			return;
		}
		if (this.speaker.level() != minecraft.level) {
			this.speaker = null;
			return;
		}
		AliceAnimator animator = AliceAnimator.of(this.speaker);
		// She may be behind the player and not drawn at all, but she still talks.
		SpeechPlayback speech = animator.speech();
		if (!this.speaker.isRemoved()) {
			animator.update(this.speaker, delta.getGameTimeDeltaPartialTick(true));
			speech = animator.speech();
		} else if (this.lostAt == 0L && speech != null) {
			// Her last words stay a moment longer than the sight of her.
			this.lostAt = Util.getMillis();
			speech.skip();
		}
		if (speech == null || !speech.isAmbient()) {
			if (speech == null) {
				this.speaker = null;
			}
			return;
		}
		if (!ClientConfig.get().captions) {
			return;
		}
		float hold = 1.4f + Math.min(2.4f, speech.text().length() * 0.022f) + (this.invites ? 1.2f : 0.0f);
		float alpha = Mth.clamp(speech.elapsed() / 0.2f, 0.0f, 1.0f) * Mth.clamp((hold - (this.lostAt == 0L ? speech.secondsSinceEnd() : (Util.getMillis() - this.lostAt) / 1000.0f)) / 0.45f, 0.0f, 1.0f);
		if (alpha <= 0.0f) {
			return;
		}

		Font font = UiFont.text();
		Font bold = UiFont.bold();
		int wrap = Math.min(MAX_WIDTH, graphics.guiWidth() - 40);
		if (this.text == null || !this.text.fits(font, speech.text(), wrap)) {
			this.text = new SpeechText(font, speech.text(), wrap);
		}
		String name = this.speaker.getDisplayName().getString();
		String hint = this.invites ? I18n.get("alice.ui.answer_hint", AliceKeys.TALK.getTranslatedKeyMessage().getString()) : "";
		float nameWidth = Ui.width(bold, name);
		int width = Math.round(Math.max(this.text.widestRow(), nameWidth + (hint.isEmpty() ? 0.0f : 14.0f + Ui.width(font, hint)))) + 18;
		int height = 12 + this.text.rows() * SpeechText.LINE_HEIGHT + 9;
		int x = (graphics.guiWidth() - width) / 2;
		// Low enough to leave the view free, and clear of the buttons on the death screen.
		int bottom = minecraft.screen instanceof DeathScreen ? graphics.guiHeight() / 4 + 122 + height : graphics.guiHeight() - 53;
		int y = bottom - height + Math.round((1.0f - Ui.easeOut(alpha)) * 5.0f);

		Ui.shadow(graphics, x, y, width, height, 10, Ui.color(0x000000, alpha * 0.32f));
		Ui.panel(graphics, x, y, width, height, 8, Ui.color(Ui.INK, alpha * 0.8f * ClientConfig.get().backgroundOpacity));
		Ui.border(graphics, x, y, width, height, 8, Ui.color(Ui.EDGE, alpha * 0.12f));
		Ui.text(graphics, bold, name, x + 9, y + 5, Ui.color(Ui.GINGER, alpha));
		int mood = animator.displayedEmotion(this.speaker).color();
		Ui.dot(graphics, Math.round(x + 9 + nameWidth + 4), y + 7, 4, Ui.color(mood, alpha));
		if (!hint.isEmpty()) {
			float ready = Mth.clamp(speech.secondsSinceEnd() / 0.4f + 0.35f, 0.0f, 1.0f);
			Ui.text(graphics, font, hint, x + width - 9 - Ui.width(font, hint), y + 5, Ui.color(Ui.CREAM, alpha * 0.45f * ready));
		}
		this.text.draw(graphics, speech, x + 9, y + 5 + 12, Ui.CREAM, alpha * 0.95f);

		int side = this.side(minecraft, delta);
		if (side != 0) {
			float sway = 1.0f + Mth.sin(speech.elapsed() * 5.0f);
			String arrow = side < 0 ? "‹" : "›";
			float ax = side < 0 ? x - 9.0f - sway : x + width + 5.0f + sway;
			Ui.text(graphics, bold, arrow, ax, y + height / 2.0f - 5.0f, Ui.color(Ui.GINGER, alpha * 0.9f));
		}
	}

	/** -1 or 1 if the player would have to turn left or right to see her, 0 if she is in view. */
	private int side(Minecraft minecraft, DeltaTracker delta) {
		Vec3 to = this.speaker.getEyePosition(delta.getGameTimeDeltaPartialTick(true)).subtract(minecraft.gameRenderer.getMainCamera().position());
		float yaw = (float) (Mth.atan2(to.z, to.x) * Mth.RAD_TO_DEG) - 90.0f;
		float off = Mth.wrapDegrees(yaw - minecraft.gameRenderer.getMainCamera().yRot());
		return Math.abs(off) < 48.0f ? 0 : off < 0.0f ? -1 : 1;
	}
}
