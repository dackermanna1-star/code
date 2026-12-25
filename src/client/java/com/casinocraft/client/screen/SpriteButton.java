package com.casinocraft.client.screen;

import com.casinocraft.CasinoCraft;
import com.casinocraft.registry.ModSounds;
import java.util.function.Supplier;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

/** Lacquered button in one of the casino's colours. */
class SpriteButton extends AbstractButton {
	enum Style {
		RED, GREEN, GOLD, DARK, BLUE;

		private final Identifier normal = CasinoCraft.id("button_" + this.name().toLowerCase(java.util.Locale.ROOT));
		private final Identifier highlighted = this.normal.withSuffix("_highlighted");
		private final Identifier disabled = this.normal.withSuffix("_disabled");
	}

	/** Receives the modifier keys, as some buttons react to shift. */
	interface Action {
		void run(boolean shift);
	}

	private final Style style;
	private final Action action;
	private Supplier<Component> label = super::getMessage;

	SpriteButton(int x, int y, int width, int height, Style style, Component message, Action action) {
		super(x, y, width, height, message);
		this.style = style;
		this.action = action;
	}

	SpriteButton tooltip(Component tooltip) {
		this.setTooltip(Tooltip.create(tooltip));
		return this;
	}

	/** Text that changes with the state of the game. */
	SpriteButton label(Supplier<Component> newLabel) {
		this.label = newLabel;
		return this;
	}

	@Override
	public void onPress(InputWithModifiers input) {
		this.action.run(input.hasShiftDown());
	}

	@Override
	public void playDownSound(SoundManager sounds) {
		sounds.play(SimpleSoundInstance.forUI(ModSounds.BUTTON, 1, 0.5F));
	}

	@Override
	protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		Identifier sprite = !this.active ? this.style.disabled : this.isHoveredOrFocused() ? this.style.highlighted : this.style.normal;
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, sprite, this.getX(), this.getY(), this.getWidth(), this.getHeight());
		this.renderLabel(graphics);
	}

	protected void renderLabel(GuiGraphics graphics) {
		Font font = Minecraft.getInstance().font;
		Component text = this.label.get();
		int width = font.width(text);
		float scale = Math.min(1, (this.getWidth() - 6F) / Math.max(width, 1));
		graphics.pose().pushMatrix();
		graphics.pose().translate(this.getX() + this.getWidth() / 2F, this.getY() + this.getHeight() / 2F);
		graphics.pose().scale(scale, scale);
		graphics.drawString(font, text, -width / 2, -4, this.active ? 0xFFFFFFFF : 0xFF9A9AA2);
		graphics.pose().popMatrix();
	}

	@Override
	protected void updateWidgetNarration(NarrationElementOutput output) {
		this.defaultButtonNarrationText(output);
	}
}
