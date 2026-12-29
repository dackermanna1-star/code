package dev.ashlar.screen.settings;

import java.util.List;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Option;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.hud.CrosshairView;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.ContainerObjectSelectionList;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.narration.NarratableEntry;
import net.minecraft.network.chat.Component;

/** The scrolling content of one settings page. */
final class SettingsList extends ContainerObjectSelectionList<SettingsList.Row> {
	private static final int SCROLLBAR_SPACE = 12;
	private static final int SIDE = 6;

	/** Any line of the list. */
	abstract static class Row extends ContainerObjectSelectionList.Entry<Row> {
		abstract int preferredHeight();

		/** Re-reads the option after it was changed from outside the row. */
		void refresh() {
		}

		void reset() {
		}
	}

	SettingsList(Minecraft minecraft, AshlarConfig.Page page, int x, int y, int width, int height) {
		super(minecraft, width, height, y, 30);
		this.setX(x);

		if (page.id().equals("crosshair")) {
			this.add(new CrosshairPreview());
		}

		for (AshlarConfig.Section section : page.sections()) {
			if (page.sections().size() > 1) {
				this.add(new Heading(section.title()));
			}

			for (Option<?> option : section.options()) {
				this.add(new OptionRow(option, this.getRowWidth()));
			}
		}
	}

	private void add(Row row) {
		this.addEntry(row, row.preferredHeight());
	}

	void resetAll() {
		this.children().forEach(Row::reset);
	}

	/** The screen draws one background behind both the navigation and the list. */
	@Override
	protected void renderListBackground(GuiGraphics graphics) {
	}

	@Override
	public int getRowWidth() {
		return this.getWidth() - SIDE * 2 - SCROLLBAR_SPACE;
	}

	@Override
	public int getRowLeft() {
		return this.getX() + SIDE;
	}

	@Override
	protected int scrollBarX() {
		return this.getRight() - SCROLLBAR_SPACE + 3;
	}

	/** Title of a group of options. */
	private static final class Heading extends Row {
		private final Component title;

		private Heading(Component title) {
			this.title = title;
		}

		@Override
		int preferredHeight() {
			return 24;
		}

		@Override
		public void renderContent(GuiGraphics graphics, int mouseX, int mouseY, boolean hovered, float partialTick) {
			Palette palette = Palette.get();

			try (Canvas canvas = Canvas.on(graphics)) {
				int y = this.getY() + 11;
				canvas.text(this.title, this.getX() + 8, y, palette.accentText);
				int lineX = this.getX() + 8 + canvas.width(this.title) + 6;
				canvas.rect(lineX, y + 4, this.getX() + this.getWidth() - 8 - lineX, 1.0F, palette.joint);
			}
		}

		@Override
		public List<? extends GuiEventListener> children() {
			return List.of();
		}

		@Override
		public List<? extends NarratableEntry> narratables() {
			return List.of();
		}
	}

	/** The crosshair on a bright, a medium and a dark background, updating as it is edited. */
	private static final class CrosshairPreview extends Row {
		private static final int[] BACKGROUNDS = {0xFFB7D0F2, 0xFF7F7F7F, 0xFF4F7A34, 0xFF17181B};
		private final CrosshairView view = new CrosshairView();

		@Override
		int preferredHeight() {
			return 62;
		}

		@Override
		public void renderContent(GuiGraphics graphics, int mouseX, int mouseY, boolean hovered, float partialTick) {
			int gap = 2;
			int width = (this.getWidth() - 16 - gap * (BACKGROUNDS.length - 1)) / BACKGROUNDS.length;
			int height = this.getHeight() - 10;

			for (int i = 0; i < BACKGROUNDS.length; i++) {
				int x = this.getX() + 8 + i * (width + gap);
				int y = this.getY() + 4;

				try (Canvas canvas = Canvas.on(graphics)) {
					canvas.face(x, y, width, height, Radius.CONTROL, BACKGROUNDS[i], 0x30FFFFFF, 0x30000000);
				}

				this.view.drawPreview(graphics, x + width / 2.0F, y + height / 2.0F);
			}
		}

		@Override
		public List<? extends GuiEventListener> children() {
			return List.of();
		}

		@Override
		public List<? extends NarratableEntry> narratables() {
			return List.of();
		}
	}
}
