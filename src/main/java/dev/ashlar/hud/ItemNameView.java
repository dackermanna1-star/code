package dev.ashlar.hud;

import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.TextTone;
import dev.ashlar.draw.UiFont;
import dev.ashlar.skin.ItemOverlays;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.world.item.ItemStack;

/** The name of a newly selected item, with its remaining durability. */
final class ItemNameView {
	static final int HEIGHT = 13;
	private static final int PADDING = 6;
	private static final float FADE_TICKS = 10.0F;

	private Component name = Component.empty();
	private String durability = "";
	private int durabilityColor;
	private int nameWidth;
	private int width;

	/** Prepares the text; call before {@link #width()}. */
	void prepare(ItemStack stack) {
		MutableComponent text = Component.empty().append(stack.getHoverName()).withStyle(stack.getRarity().color());

		if (stack.has(DataComponents.CUSTOM_NAME)) {
			text.withStyle(ChatFormatting.ITALIC);
		}

		Font font = Minecraft.getInstance().font;
		this.name = text;
		this.nameWidth = font.width(text);
		this.width = this.nameWidth + PADDING * 2;
		this.durability = "";

		if (stack.isDamaged()) {
			this.durability = Integer.toString(stack.getMaxDamage() - stack.getDamageValue());
			this.durabilityColor = ItemOverlays.durabilityColor(ItemOverlays.durability(stack));
			this.width += font.width(Canvas.styled(this.durability, UiFont.Role.SMALL)) + 6;
		}
	}

	int width() {
		return this.width;
	}

	static float opacity(float ticksLeft) {
		return Math.min(1.0F, ticksLeft / FADE_TICKS);
	}

	void draw(Canvas canvas, float opacity) {
		Palette palette = Palette.get();
		canvas.alpha(opacity);
		canvas.face(0.0F, 0.0F, this.width, HEIGHT, Radius.CONTROL, palette.hudFace, palette.hudEdge, 0x30000000);
		TextTone.Mode tone = TextTone.use(TextTone.Mode.DARK);
		canvas.text(this.name, PADDING, 3, Colors.WHITE);
		TextTone.restore(tone);

		if (!this.durability.isEmpty()) {
			canvas.text(this.durability, UiFont.Role.SMALL, PADDING + this.nameWidth + 6, 4, this.durabilityColor, false);
		}
	}
}
