package dev.ashlar.screen;

import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.hud.Bounds;
import dev.ashlar.hud.Hud;
import dev.ashlar.hud.HudPart;
import dev.ashlar.hud.HudPlacements;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.narration.NarratedElementType;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;

/** Arranges the HUD by dragging its parts. Works with sample values, so it can be opened anywhere. */
public final class HudEditorScreen extends Screen {
	private static final HudPart[] PARTS = HudPart.values();
	private static final float SNAP_DISTANCE = 4.0F;
	private static final float SCALE_STEP = 0.05F;
	private static final int TOOLBAR_HEIGHT = 50;

	private final @Nullable Screen parent;
	private @Nullable HudPart selected;
	private @Nullable HudPart dragged;
	private float grabX;
	private float grabY;
	private float guideX = -1.0F;
	private float guideY = -1.0F;
	private boolean toolbarAtTop;

	private Button resetPart;

	public HudEditorScreen(@Nullable Screen parent) {
		super(Component.translatable("ashlar.editor.title"));
		this.parent = parent;
		this.resetPart = Button.builder(Component.translatable("ashlar.editor.reset_one"), button -> this.resetSelected()).build();
	}

	@Override
	protected void init() {
		int buttonWidth = 74;
		int x = (this.width - buttonWidth * 3 - 8) / 2;
		int y = this.toolbarY() + 24;
		this.resetPart.setRectangle(buttonWidth, 20, x, y);
		this.addRenderableWidget(this.resetPart);
		this.addRenderableWidget(Button.builder(Component.translatable("ashlar.editor.reset_all"), button -> HudPlacements.resetAll())
				.bounds(x + buttonWidth + 4, y, buttonWidth, 20).build());
		this.addRenderableWidget(Button.builder(CommonComponents.GUI_DONE, button -> this.onClose()).bounds(x + (buttonWidth + 4) * 2, y, buttonWidth, 20).build());
	}

	private int toolbarY() {
		return this.toolbarAtTop ? 26 : (this.height - TOOLBAR_HEIGHT) * 2 / 5;
	}

	@Override
	public void added() {
		super.added();
		Hud.setEditing(true);
	}

	@Override
	public void removed() {
		Hud.setEditing(false);
		AshlarConfig.save();
	}

	@Override
	public void onClose() {
		this.minecraft.setScreen(this.parent);
	}

	private void resetSelected() {
		if (this.selected != null) {
			HudPlacements.reset(this.selected);
		}
	}

	// ------------------------------------------------------------------- drawing

	@Override
	public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		// No blur or veil in a world: the point is to judge the HUD against the real scene.
		if (this.minecraft.level == null) {
			this.renderPanorama(graphics, partialTick);
		}
	}

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		this.resetPart.active = this.selected != null && !HudPlacements.get(this.selected).isDefault();

		try (Canvas canvas = Canvas.on(graphics)) {
			this.drawGrid(canvas);
		}

		Hud.drawEditorSample(graphics);
		graphics.nextStratum();
		HudPart hovered = this.dragged != null ? this.dragged : this.partAt(mouseX, mouseY);

		try (Canvas canvas = Canvas.on(graphics)) {
			for (HudPart part : PARTS) {
				this.drawOutline(canvas, part, part == hovered, part == this.selected);
			}

			this.drawGuides(canvas);
			this.drawToolbar(canvas, hovered != null ? hovered : this.selected);
		}

		super.render(graphics, mouseX, mouseY, partialTick);
	}

	/** Thirds of the screen: the areas that decide which edge or corner a part is attached to. */
	private void drawGrid(Canvas canvas) {
		canvas.rect(0.0F, 0.0F, this.width, this.height, 0x30000000);
		int color = 0x18FFFFFF;

		for (int i = 1; i < 3; i++) {
			canvas.rect(this.width * i / 3.0F, 0.0F, Canvas.pixel(), this.height, color);
			canvas.rect(0.0F, this.height * i / 3.0F, this.width, Canvas.pixel(), color);
		}
	}

	private void drawOutline(Canvas canvas, HudPart part, boolean hovered, boolean isSelected) {
		Palette palette = Palette.get();
		Bounds bounds = HudPlacements.bounds(part);
		float x = bounds.x - 2.0F;
		float y = bounds.y - 2.0F;
		float width = bounds.width * bounds.scale + 4.0F;
		float height = bounds.height * bounds.scale + 4.0F;
		boolean hidden = !HudPlacements.get(part).visible();

		if (hidden) {
			canvas.block(x, y, width, height, Radius.CONTROL, 0xB0101113);
			Component label = Component.translatable("ashlar.editor.hidden");
			canvas.text(label, Math.round(x + (width - canvas.width(label)) / 2.0F), Math.round(y + height / 2.0F) - 4, palette.hudTextMuted);
		}

		int color = isSelected ? palette.accent : hovered ? Colors.WHITE : 0x50FFFFFF;
		canvas.outline(x, y, width, height, Radius.CONTROL, color);
	}

	private void drawGuides(Canvas canvas) {
		int color = Colors.withAlpha(Palette.get().accent, 0.9F);

		if (this.guideX >= 0.0F) {
			canvas.rect(this.guideX, 0.0F, Canvas.pixel(), this.height, color);
		}

		if (this.guideY >= 0.0F) {
			canvas.rect(0.0F, this.guideY, this.width, Canvas.pixel(), color);
		}
	}

	private void drawToolbar(Canvas canvas, @Nullable HudPart part) {
		Palette palette = Palette.get();
		int width = Math.min(this.width - 8, 250);
		int x = (this.width - width) / 2;
		int y = this.toolbarY();
		canvas.panel(x, y, width, TOOLBAR_HEIGHT);
		Component title = this.title;
		Component detail = Component.translatable("ashlar.editor.hint");

		if (part != null) {
			title = part.label();
			detail = Component.literal(Math.round(HudPlacements.get(part).scale() * 100.0F) + "%");
		}

		int textY = y + 8;

		if (part == null) {
			int detailWidth = canvas.width(detail);

			if (detailWidth <= width - 16) {
				canvas.text(detail, (this.width - detailWidth) / 2, textY, palette.text);
			} else {
				canvas.text(title, (this.width - canvas.width(title)) / 2, textY, palette.text);
			}
		} else {
			canvas.text(title, x + 10, textY, palette.text);
			canvas.text(detail, x + width - 10 - canvas.width(detail), textY, palette.textMuted);
		}
	}

	// --------------------------------------------------------------------- input

	/** The smallest part under the cursor, so that parts inside or behind others stay reachable. */
	private @Nullable HudPart partAt(double x, double y) {
		HudPart best = null;
		float bestArea = Float.MAX_VALUE;

		for (HudPart part : PARTS) {
			Bounds bounds = HudPlacements.bounds(part);
			float area = bounds.width * bounds.height * bounds.scale * bounds.scale;

			if (bounds.contains(x, y) && area < bestArea) {
				best = part;
				bestArea = area;
			}
		}

		return best;
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		if (super.mouseClicked(event, doubleClick)) {
			return true;
		}

		HudPart part = this.partAt(event.x(), event.y());
		this.selected = part;

		if (part == null) {
			return false;
		}

		if (event.button() == GLFW.GLFW_MOUSE_BUTTON_RIGHT) {
			HudPlacements.setVisible(part, !HudPlacements.get(part).visible());
		} else if (event.button() == GLFW.GLFW_MOUSE_BUTTON_LEFT) {
			Bounds bounds = HudPlacements.bounds(part);
			this.dragged = part;
			this.grabX = (float) event.x() - bounds.x;
			this.grabY = (float) event.y() - bounds.y;
		}

		return true;
	}

	@Override
	public boolean mouseDragged(MouseButtonEvent event, double deltaX, double deltaY) {
		if (this.dragged == null) {
			return super.mouseDragged(event, deltaX, deltaY);
		}

		Bounds bounds = HudPlacements.bounds(this.dragged);
		float x = (float) event.x() - this.grabX;
		float y = (float) event.y() - this.grabY;
		this.guideX = -1.0F;
		this.guideY = -1.0F;

		// Holding Shift moves freely.
		if (!event.hasShiftDown()) {
			x = this.snap(x, bounds.width * bounds.scale, this.width, true);
			y = this.snap(y, bounds.height * bounds.scale, this.height, false);
		}

		HudPlacements.moveTo(this.dragged, Hud.editorFrame(), x, y);
		return true;
	}

	/** Snaps an edge or the centre of the dragged part to the screen centre and to the other parts. */
	private float snap(float start, float size, float screen, boolean horizontal) {
		float best = SNAP_DISTANCE;
		float result = start;
		float guide = -1.0F;

		for (int target = -1; target < PARTS.length; target++) {
			if (target >= 0 && PARTS[target] == this.dragged) {
				continue;
			}

			Bounds other = target < 0 ? null : HudPlacements.bounds(PARTS[target]);

			for (int line = 0; line < 3; line++) {
				// Screen: near edge, centre and far edge with a small margin. Parts: their own three lines.
				float position = other == null ? (line == 0 ? 3.0F : line == 1 ? screen / 2.0F : screen - 3.0F)
						: horizontal ? other.x + other.width * other.scale * line / 2.0F : other.y + other.height * other.scale * line / 2.0F;
				float own = start + size * line / 2.0F;
				float distance = Math.abs(position - own);

				if (distance < best) {
					best = distance;
					result = start + position - own;
					guide = position;
				}
			}
		}

		if (horizontal) {
			this.guideX = guide;
		} else {
			this.guideY = guide;
		}

		return result;
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		this.dragged = null;
		this.guideX = -1.0F;
		this.guideY = -1.0F;
		return super.mouseReleased(event);
	}

	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
		HudPart part = this.partAt(mouseX, mouseY);

		if (part == null || scrollY == 0.0) {
			return false;
		}

		this.selected = part;
		this.resize(part, scrollY > 0.0 ? 1 : -1);
		return true;
	}

	/**
	 * Changes the scale by the smallest amount that is visible. Scales are rounded to whole screen
	 * pixels, so several 5% steps can lead to the same size; those are skipped.
	 */
	private void resize(HudPart part, int direction) {
		HudPlacements.Placement placement = HudPlacements.get(part);
		float before = HudPlacements.effectiveScale(part, Hud.editorFrame());

		for (int i = 0; i < 20; i++) {
			float previous = placement.scale();
			HudPlacements.setScale(part, previous + direction * SCALE_STEP);

			if (placement.scale() == previous || HudPlacements.effectiveScale(part, Hud.editorFrame()) != before) {
				return;
			}
		}
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (event.key() == GLFW.GLFW_KEY_TAB && this.getFocused() == null) {
			int step = event.hasShiftDown() ? PARTS.length - 1 : 1;
			this.selected = PARTS[this.selected == null ? 0 : (this.selected.ordinal() + step) % PARTS.length];
			this.triggerImmediateNarration(false);
			return true;
		}

		if (this.selected != null) {
			float distance = event.hasShiftDown() ? 10.0F : 1.0F;

			switch (event.key()) {
				case GLFW.GLFW_KEY_LEFT -> this.nudge(-distance, 0.0F);
				case GLFW.GLFW_KEY_RIGHT -> this.nudge(distance, 0.0F);
				case GLFW.GLFW_KEY_UP -> this.nudge(0.0F, -distance);
				case GLFW.GLFW_KEY_DOWN -> this.nudge(0.0F, distance);
				case GLFW.GLFW_KEY_EQUAL, GLFW.GLFW_KEY_KP_ADD -> this.resize(this.selected, 1);
				case GLFW.GLFW_KEY_MINUS, GLFW.GLFW_KEY_KP_SUBTRACT -> this.resize(this.selected, -1);
				case GLFW.GLFW_KEY_DELETE, GLFW.GLFW_KEY_BACKSPACE -> HudPlacements.setVisible(this.selected, !HudPlacements.get(this.selected).visible());
				default -> {
					return super.keyPressed(event);
				}
			}

			return true;
		}

		return super.keyPressed(event);
	}

	private void nudge(float x, float y) {
		if (this.selected != null) {
			Bounds bounds = HudPlacements.bounds(this.selected);
			HudPlacements.moveTo(this.selected, Hud.editorFrame(), bounds.x + x, bounds.y + y);
		}
	}

	@Override
	protected void updateNarrationState(NarrationElementOutput output) {
		output.add(NarratedElementType.TITLE, this.selected == null ? this.title : this.selected.label());
		output.add(NarratedElementType.USAGE, Component.translatable("ashlar.editor.hint_keys"));
	}
}
