package net.alicemod.client.ui;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;

/** A softly rounded button: one of the answers, or one of the quieter actions below them. */
final class Chip extends AbstractWidget {
	static final int HEIGHT = 15;

	private final Font font;
	private final String label;
	private final String key;
	private final boolean quiet;
	private final Runnable action;
	private float glow;
	private float shown;
	private float press;
	private float delay;
	private float presence = 1.0f;

	/** @param key the key that picks this answer, shown in front of it */
	Chip(Font font, String label, @Nullable String key, boolean quiet, float delay, Runnable action) {
		super(0, 0, 0, HEIGHT, Component.literal(label));
		this.font = font;
		this.label = label;
		this.key = key == null ? "" : key;
		this.quiet = quiet;
		this.delay = delay;
		this.action = action;
		this.width = Math.round(this.labelOffset() + Ui.width(font, label) + 8.0f);
	}

	private float labelOffset() {
		return this.key.isEmpty() ? 8.0f : 8.0f + Ui.width(this.font, this.key) + 5.0f;
	}

	/** How present the chip should be: 1 normally, less while it cannot be used or was not chosen. */
	void setPresence(float presence) {
		this.presence = presence;
	}

	void markChosen() {
		this.press = 1.0f;
	}

	void draw(GuiGraphics graphics, int mouseX, int mouseY, float seconds, float alpha, float offsetY) {
		this.delay -= seconds;
		this.shown = Ui.approach(this.shown, this.delay > 0.0f ? 0.0f : this.presence, 14.0f, seconds);
		boolean lit = this.active && (this.isMouseOver(mouseX, mouseY) || this.isFocused());
		this.isHovered = this.isMouseOver(mouseX, mouseY);
		this.glow = Ui.approach(this.glow, lit ? 1.0f : 0.0f, 18.0f, seconds);
		this.press = Ui.approach(this.press, 0.0f, 3.0f, seconds);
		float visible = alpha * this.shown;
		if (visible < 0.01f) {
			return;
		}
		if (this.isHovered && this.active) {
			this.handleCursor(graphics);
		}
		graphics.pose().pushMatrix();
		graphics.pose().translate(0.0f, offsetY + (1.0f - Math.min(1.0f, this.shown / Math.max(0.01f, this.presence))) * 4.0f);
		float base = this.quiet ? 0.0f : 0.075f;
		Ui.panel(graphics, this.getX(), this.getY(), this.width, this.height, 6, Ui.color(Ui.EDGE, visible * (base + this.glow * 0.13f + this.press * 0.2f)));
		if (!this.quiet || this.glow > 0.0f) {
			Ui.border(graphics, this.getX(), this.getY(), this.width, this.height, 6, Ui.color(Ui.GINGER, visible * ((this.quiet ? 0.0f : 0.16f) + this.glow * 0.55f + this.press * 0.3f)));
		}
		float textY = this.getY() + 3.5f;
		if (!this.key.isEmpty()) {
			Ui.text(graphics, this.font, this.key, this.getX() + 7.0f, textY, Ui.color(Ui.GINGER, visible * (0.6f + this.glow * 0.4f)));
		}
		Ui.text(graphics, this.font, this.label, this.getX() + this.labelOffset() - (this.key.isEmpty() ? 0.0f : 1.0f), textY, Ui.color(Ui.CREAM, visible * (this.quiet ? 0.55f + this.glow * 0.45f : 0.86f + this.glow * 0.14f)));
		graphics.pose().popMatrix();
	}

	@Override
	protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		// Drawn by the screen, which knows about its animation.
	}

	@Override
	public void onClick(MouseButtonEvent event, boolean doubled) {
		this.action.run();
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (this.isActive() && event.isSelection()) {
			this.playDownSound(net.minecraft.client.Minecraft.getInstance().getSoundManager());
			this.action.run();
			return true;
		}
		return false;
	}

	@Override
	protected void updateWidgetNarration(NarrationElementOutput output) {
		this.defaultButtonNarrationText(output);
	}
}
