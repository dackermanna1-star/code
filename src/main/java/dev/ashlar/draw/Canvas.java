package dev.ashlar.draw;

import com.mojang.blaze3d.pipeline.RenderPipeline;
import org.jspecify.annotations.Nullable;

import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.locale.Language;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FormattedText;
import net.minecraft.util.FormattedCharSequence;

/**
 * The drawing surface of the design system.
 *
 * <p>Shapes collect in one batch until something that is not a plain quad (text, an icon, an item)
 * has to go on top, or until {@link #close()}. Use it in a try-with-resources block:
 *
 * <pre>{@code
 * try (Canvas canvas = Canvas.on(graphics)) {
 *     canvas.panel(x, y, width, height);
 *     canvas.text(title, x + 8, y + 8, Palette.get().text);
 * }
 * }</pre>
 */
public final class Canvas implements AutoCloseable {
	private final GuiGraphics graphics;
	private final Font font;
	private float alpha = 1.0F;
	private RenderPipeline pipeline = RenderPipelines.GUI;
	private @Nullable QuadBatch batch;

	private Canvas(GuiGraphics graphics) {
		this.graphics = graphics;
		this.font = Minecraft.getInstance().font;
	}

	public static Canvas on(GuiGraphics graphics) {
		return new Canvas(graphics);
	}

	/** Size of one physical pixel in GUI pixels, for hairlines. */
	public static float pixel() {
		return 1.0F / Minecraft.getInstance().getWindow().getGuiScale();
	}

	public GuiGraphics graphics() {
		return this.graphics;
	}

	/** Multiplies everything drawn from now on by {@code alpha}. */
	public Canvas alpha(float alpha) {
		this.alpha = alpha;
		return this;
	}

	/** Switches between normal blending and inverting what is behind (for the crosshair). */
	public Canvas invert(boolean invert) {
		this.flush();
		this.pipeline = invert ? RenderPipelines.GUI_INVERT : RenderPipelines.GUI;
		return this;
	}

	// ------------------------------------------------------------------ shapes

	public void rect(float x, float y, float width, float height, int color) {
		this.corners(x, y, width, height, color, color, color, color);
	}

	public void verticalGradient(float x, float y, float width, float height, int top, int bottom) {
		this.corners(x, y, width, height, top, bottom, bottom, top);
	}

	public void horizontalGradient(float x, float y, float width, float height, int left, int right) {
		this.corners(x, y, width, height, left, left, right, right);
	}

	private void corners(float x, float y, float width, float height, int topLeft, int bottomLeft, int bottomRight, int topRight) {
		if (width <= 0.0F || height <= 0.0F) {
			return;
		}

		if (this.alpha < 1.0F) {
			topLeft = Colors.fade(topLeft, this.alpha);
			bottomLeft = Colors.fade(bottomLeft, this.alpha);
			bottomRight = Colors.fade(bottomRight, this.alpha);
			topRight = Colors.fade(topRight, this.alpha);
		}

		if ((topLeft | bottomLeft | bottomRight | topRight) >>> 24 == 0) {
			return;
		}

		if (this.batch == null) {
			this.batch = new QuadBatch(this.pipeline, this.graphics.pose(), this.graphics.scissorStack.peek());
		}

		this.batch.add(x, y, x + width, y + height, topLeft, bottomLeft, bottomRight, topRight);
	}

	/** A filled rectangle with pixel-cut corners. */
	public void block(float x, float y, float width, float height, Radius radius, int color) {
		int[] insets = radius.insets();
		int rows = Math.min(insets.length, (int) Math.min(width, height) / 2);

		for (int row = 0; row < rows; row++) {
			int inset = insets[row];
			this.rect(x + inset, y + row, width - inset * 2, 1.0F, color);
			this.rect(x + inset, y + height - row - 1, width - inset * 2, 1.0F, color);
		}

		this.rect(x, y + rows, width, height - rows * 2, color);
	}

	/** A one-pixel outline that follows the same corner cuts as {@link #block}. */
	public void outline(float x, float y, float width, float height, Radius radius, int color) {
		int[] insets = radius.insets();
		int first = insets.length == 0 ? 0 : insets[0];
		this.rect(x + first, y, width - first * 2, 1.0F, color);
		this.rect(x + first, y + height - 1, width - first * 2, 1.0F, color);

		for (int row = 1; row < insets.length; row++) {
			int run = Math.max(1, insets[row - 1] - insets[row]);
			this.rect(x + insets[row], y + row, run, 1.0F, color);
			this.rect(x + width - insets[row] - run, y + row, run, 1.0F, color);
			this.rect(x + insets[row], y + height - row - 1, run, 1.0F, color);
			this.rect(x + width - insets[row] - run, y + height - row - 1, run, 1.0F, color);
		}

		int rows = Math.max(1, insets.length);
		this.rect(x, y + rows, 1.0F, height - rows * 2, color);
		this.rect(x + width - 1, y + rows, 1.0F, height - rows * 2, color);
	}

	/** A raised block: lit from above, shaded below. */
	public void face(float x, float y, float width, float height, Radius radius, int color, int lit, int shade) {
		this.block(x, y, width, height, radius, color);
		int inset = radius.size();
		this.rect(x + inset, y, width - inset * 2, 1.0F, lit);
		this.rect(x + inset, y + height - 1, width - inset * 2, 1.0F, shade);
	}

	/** A recess: the edge above it casts a shadow into it. */
	public void well(float x, float y, float width, float height, Radius radius, int color) {
		this.block(x, y, width, height, radius, color);
		int inset = radius.size();
		this.rect(x + inset, y, width - inset * 2, 1.0F, Palette.get().wellShade);
	}

	/** A stepped shadow around, never beneath, a translucent surface. */
	public void shadow(float x, float y, float width, float height, float strength) {
		int near = Colors.withAlpha(Palette.get().shadow, 0.30F * strength);
		int mid = Colors.withAlpha(Palette.get().shadow, 0.16F * strength);
		int far = Colors.withAlpha(Palette.get().shadow, 0.08F * strength);
		int cut = Radius.PANEL.size();
		this.rect(x + cut, y - 1, width - cut * 2, 1.0F, mid);
		this.rect(x - 1, y + cut, 1.0F, height - cut * 2, near);
		this.rect(x + width, y + cut, 1.0F, height - cut * 2, near);
		this.rect(x + cut, y + height, width - cut * 2, 1.0F, near);
		this.rect(x + cut - 1, y + height + 1, width - cut * 2 + 2, 1.0F, mid);
		this.rect(x + cut + 1, y + height + 2, width - cut * 2 - 2, 1.0F, far);
	}

	/** The standard panel: shadow, face and lit edges in theme colours. */
	public void panel(float x, float y, float width, float height) {
		Palette palette = Palette.get();
		this.shadow(x, y, width, height, 1.0F);
		this.face(x, y, width, height, Radius.PANEL, palette.surface, palette.edgeLit, palette.edgeShade);
	}

	// ------------------------------------------------------------ icons and text

	public void icon(Icon icon, int x, int y, int color) {
		this.flush();
		this.graphics.blitSprite(RenderPipelines.GUI_TEXTURED, icon.sprite(), x, y, icon.width(), icon.height(), Colors.fade(color, this.alpha));
	}

	/** Draws the part of an icon starting at ({@code u}, {@code v}), for progress indicators. */
	public void iconPart(Icon icon, int x, int y, int u, int v, int width, int height, int color) {
		if (width > 0 && height > 0) {
			this.flush();
			this.graphics.blitSprite(RenderPipelines.GUI_TEXTURED, icon.sprite(), icon.width(), icon.height(), u, v, x + u, y + v, width, height,
					Colors.fade(color, this.alpha));
		}
	}

	public int width(Component text) {
		return this.font.width(text);
	}

	public int width(String text, UiFont.Role role) {
		return this.font.width(styled(text, role));
	}

	public void text(Component text, int x, int y, int color) {
		this.text(text.getVisualOrderText(), x, y, color, false);
	}

	public void text(FormattedCharSequence text, int x, int y, int color, boolean shadow) {
		this.flush();
		int faded = Colors.fade(color, this.alpha);

		// The font treats an alpha below 4 as "fully opaque", so stop drawing before that.
		if (Colors.alpha(faded) > 3) {
			this.graphics.drawString(this.font, text, x, y, faded, shadow);
		}
	}

	public void text(String text, UiFont.Role role, int x, int y, int color, boolean shadow) {
		this.text(styled(text, role), x, y, color, shadow);
	}

	/** Text with a thin dark outline, for text that lies directly on the world. */
	public void outlinedText(String text, UiFont.Role role, int x, int y, int color) {
		FormattedCharSequence sequence = styled(text, role);
		int outline = Colors.withAlpha(0xFF101113, 0.85F * Colors.alpha(color) / 255.0F);
		float offset = Math.max(pixel(), 0.5F);

		for (int side = 0; side < 4; side++) {
			this.graphics.pose().pushMatrix();
			this.graphics.pose().translate(side == 0 ? -offset : side == 1 ? offset : 0.0F, side == 2 ? -offset : side == 3 ? offset : 0.0F);
			this.text(sequence, x, y, outline, false);
			this.graphics.pose().popMatrix();
		}

		this.text(sequence, x, y, color, false);
	}

	public static FormattedCharSequence styled(String text, UiFont.Role role) {
		return FormattedCharSequence.forward(text, UiFont.style(role));
	}

	/** Shortens {@code text} with an ellipsis so that it fits into {@code width}. */
	public FormattedCharSequence fit(Component text, int width) {
		if (this.font.width(text) <= width) {
			return text.getVisualOrderText();
		}

		int room = Math.max(0, width - this.font.width("\u2026"));
		return Language.getInstance().getVisualOrder(
				FormattedText.composite(this.font.substrByWidth(text, room), FormattedText.of("\u2026")));
	}

	/** Submits the collected shapes so that whatever is drawn next lies on top of them. */
	public void flush() {
		if (this.batch != null && !this.batch.isEmpty()) {
			this.graphics.guiRenderState.submitGuiElement(this.batch);
		}

		this.batch = null;
	}

	@Override
	public void close() {
		this.flush();
	}
}
