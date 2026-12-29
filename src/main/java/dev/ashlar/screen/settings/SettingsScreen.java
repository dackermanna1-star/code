package dev.ashlar.screen.settings;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.AshlarConfig.Page;
import dev.ashlar.config.Choices.Typeface;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.screen.HudEditorScreen;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.StyledWidget;
import dev.ashlar.widget.WidgetStyle;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;

/** The mod's settings. Changes apply immediately and are saved when the screen closes. */
public final class SettingsScreen extends Screen {
	private static final Component TITLE = Component.translatable("ashlar.settings.title");
	private static final int NAVIGATION_ROW = 20;
	private static final int MAX_CONTENT = 460;
	/** Below this width the page names give way to their icons. */
	private static final int COMPACT_BELOW = 400;
	private static final Map<String, Icon> PAGE_ICONS = Map.of("appearance", Icon.PALETTE, "hud", Icon.LAYOUT, "crosshair", Icon.CROSSHAIR,
			"inventory", Icon.INVENTORY, "accessibility", Icon.ACCESSIBILITY);

	/** Remembered so that reopening the screen continues where the player left off. */
	private static int lastPage;

	private final @Nullable Screen parent;
	private HeaderAndFooterLayout layout = new HeaderAndFooterLayout(this);
	private final List<Button> navigation = new ArrayList<>();
	private @Nullable SettingsList list;
	private int navigationWidth;
	private int left;
	private boolean compact;
	private Typeface typeface = AshlarConfig.TYPEFACE.get();

	public SettingsScreen(@Nullable Screen parent) {
		super(TITLE);
		this.parent = parent;
	}

	@Override
	protected void init() {
		this.typeface = AshlarConfig.TYPEFACE.get();
		this.navigation.clear();
		// Also called when the window is resized; a used layout would keep the previous title.
		this.layout = new HeaderAndFooterLayout(this);
		this.compact = this.width < COMPACT_BELOW;
		this.navigationWidth = this.compact ? 32 : 120;
		int content = Math.min(MAX_CONTENT, this.width - this.navigationWidth - 8);
		this.left = Math.max(4, (this.width - this.navigationWidth - content) / 2);

		this.layout.addTitleHeader(TITLE, this.font);
		int y = this.layout.getHeaderHeight() + 8;

		for (int i = 0; i < AshlarConfig.PAGES.size(); i++) {
			Page page = AshlarConfig.PAGES.get(i);
			int index = i;
			Button button = this.addRenderableWidget(Button.builder(page.title(), pressed -> this.open(index)).bounds(this.left, y, this.navigationWidth - 6, NAVIGATION_ROW).build());
			((StyledWidget) button).ashlar$setStyle(new WidgetStyle(Kind.NAVIGATION, PAGE_ICONS.getOrDefault(page.id(), Icon.OPTIONS)));

			if (this.compact) {
				button.setTooltip(Tooltip.create(page.title()));
			}

			this.navigation.add(button);
			y += NAVIGATION_ROW + 1;
		}

		this.layout.visitWidgets(this::addRenderableWidget);
		this.layout.arrangeElements();

		int buttonWidth = Math.min(120, (this.width - 24) / 3);
		int footerY = this.height - this.layout.getFooterHeight() + (this.layout.getFooterHeight() - 20) / 2;
		int footerX = (this.width - buttonWidth * 3 - 8) / 2;
		this.addRenderableWidget(Button.builder(Component.translatable("ashlar.settings.reset_page"), button -> this.resetPage())
				.bounds(footerX, footerY, buttonWidth, 20).build());
		this.addRenderableWidget(Button.builder(Component.translatable("ashlar.settings.edit_hud"), button -> this.minecraft.setScreen(new HudEditorScreen(this)))
				.bounds(footerX + buttonWidth + 4, footerY, buttonWidth, 20).build());
		this.addRenderableWidget(Button.builder(CommonComponents.GUI_DONE, button -> this.onClose()).bounds(footerX + (buttonWidth + 4) * 2, footerY, buttonWidth, 20).build());

		this.open(Mth.clamp(lastPage, 0, AshlarConfig.PAGES.size() - 1));
	}

	private void open(int index) {
		lastPage = index;

		if (this.list != null) {
			this.removeWidget(this.list);
		}

		int x = this.left + this.navigationWidth;
		int top = this.layout.getHeaderHeight();
		int width = Math.min(MAX_CONTENT, this.width - x - 4);
		int height = this.height - top - this.layout.getFooterHeight();
		this.list = this.addRenderableWidget(new SettingsList(this.minecraft, AshlarConfig.PAGES.get(index), x, top, width, height));
	}

	private void resetPage() {
		if (this.list != null) {
			this.list.resetAll();
		}
	}

	@Override
	public void tick() {
		// The typeface changes the width of every text, so everything has to be measured again.
		if (this.typeface != AshlarConfig.TYPEFACE.get()) {
			this.rebuildWidgets();
		}
	}

	@Override
	public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		super.renderBackground(graphics, mouseX, mouseY, partialTick);

		try (Canvas canvas = Canvas.on(graphics)) {
			// Long texts need a calmer background than the world provides.
			canvas.rect(0.0F, this.layout.getHeaderHeight(), this.width, this.height - this.layout.getHeaderHeight() - this.layout.getFooterHeight(),
					Colors.withAlpha(Palette.get().surface, 0.72F));
			this.drawCurrentPage(canvas);
		}
	}

	private void drawCurrentPage(Canvas canvas) {
		if (lastPage < this.navigation.size()) {
			Button current = this.navigation.get(lastPage);
			Palette palette = Palette.get();
			canvas.face(current.getX(), current.getY(), current.getWidth(), current.getHeight(), Radius.CONTROL, palette.raised, palette.edgeLit, palette.edgeShade);
			canvas.rect(current.getX() + 1, current.getY() + 3, 2.0F, current.getHeight() - 6, palette.accent);
		}
	}

	@Override
	public void onClose() {
		this.minecraft.setScreen(this.parent);
	}

	@Override
	public void removed() {
		AshlarConfig.save();
	}
}
