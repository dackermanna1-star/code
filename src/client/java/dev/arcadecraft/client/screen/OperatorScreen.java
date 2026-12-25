package dev.arcadecraft.client.screen;

import dev.arcadecraft.menu.OperatorMenu;
import dev.arcadecraft.sim.PrizePit;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Inventory;
import org.jspecify.annotations.Nullable;

/** The operator panel behind the coin door. */
public final class OperatorScreen extends AbstractContainerScreen<OperatorMenu> {
	private static final int ACCENT = 0xFF4FD8FF;

	private ArcadeGui.@Nullable NeonButton collect;
	private ArcadeGui.@Nullable NeonButton autoRestock;

	public OperatorScreen(OperatorMenu menu, Inventory inventory, Component title) {
		super(menu, inventory, title);
		int inventoryTop = OperatorMenu.inventoryTop(menu.isClaw());
		imageWidth = 176;
		imageHeight = inventoryTop + 83;
		inventoryLabelY = inventoryTop - 11;
	}

	@Override
	protected void init() {
		super.init();
		button(8, 29, 14, 14, Component.literal("<"), OperatorMenu.BUTTON_DIFFICULTY_DOWN);
		button(70, 29, 14, 14, Component.literal(">"), OperatorMenu.BUTTON_DIFFICULTY_UP);
		button(92, 29, 14, 14, Component.literal("-"), OperatorMenu.BUTTON_PRICE_DOWN);
		button(154, 29, 14, 14, Component.literal("+"), OperatorMenu.BUTTON_PRICE_UP);
		collect = button(112, 48, 56, 14, Component.translatable("gui.arcadecraft.operator.collect"), OperatorMenu.BUTTON_COLLECT);
		if (menu.isClaw()) {
			boolean creative = minecraft.player.hasInfiniteMaterials();
			autoRestock = button(8, OperatorMenu.STOCK_Y + 39, creative ? 104 : 160, 14, Component.empty(), OperatorMenu.BUTTON_AUTO_RESTOCK);
			if (creative) {
				button(116, OperatorMenu.STOCK_Y + 39, 52, 14, Component.translatable("gui.arcadecraft.operator.fill"), OperatorMenu.BUTTON_FILL);
			}
		}
		containerTick();
	}

	private ArcadeGui.NeonButton button(int x, int y, int width, int height, Component label, int id) {
		return addRenderableWidget(new ArcadeGui.NeonButton(leftPos + x, topPos + y, width, height, label, ACCENT,
				() -> minecraft.gameMode.handleInventoryButtonClick(menu.containerId, id)));
	}

	@Override
	protected void containerTick() {
		collect.active = menu.coins() > 0;
		if (autoRestock != null) {
			autoRestock.setMessage(Component.translatable("gui.arcadecraft.operator.auto_restock",
					Component.translatable(menu.autoRestock() ? "options.on" : "options.off")));
		}
	}

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		super.render(graphics, mouseX, mouseY, partialTick);
		renderTooltip(graphics, mouseX, mouseY);
	}

	@Override
	protected void renderBg(GuiGraphics graphics, float partialTick, int mouseX, int mouseY) {
		ArcadeGui.panel(graphics, leftPos, topPos, imageWidth, imageHeight, ACCENT);
		ArcadeGui.inventorySlots(graphics, leftPos + 8, topPos + OperatorMenu.inventoryTop(menu.isClaw()));
		if (menu.isClaw()) {
			for (int slot = 0; slot < PrizePit.CAPACITY; slot++) {
				ArcadeGui.slot(graphics, leftPos + OperatorMenu.STOCK_X + slot % OperatorMenu.STOCK_COLUMNS * 18,
						topPos + OperatorMenu.STOCK_Y + slot / OperatorMenu.STOCK_COLUMNS * 18);
			}
		}
	}

	@Override
	protected void renderLabels(GuiGraphics graphics, int mouseX, int mouseY) {
		graphics.drawString(font, title, titleLabelX, titleLabelY, ACCENT, false);
		graphics.drawString(font, playerInventoryTitle, inventoryLabelX, inventoryLabelY, ArcadeGui.MUTED, false);
		centered(graphics, Component.translatable("gui.arcadecraft.operator.difficulty"), 46, 19, ArcadeGui.MUTED);
		centered(graphics, Component.translatable("gui.arcadecraft.difficulty." + menu.difficulty().id()), 46, 32, ArcadeGui.GOLD);
		centered(graphics, Component.translatable("gui.arcadecraft.operator.price"), 130, 19, ArcadeGui.MUTED);
		centered(graphics, menu.price() == 0 ? Component.translatable("gui.arcadecraft.operator.free") : Component.literal(Integer.toString(menu.price())), 130, 32, ArcadeGui.GOLD);
		graphics.drawString(font, Component.translatable("gui.arcadecraft.operator.coins", menu.coins()), 8, 51, ArcadeGui.TEXT, false);
		Component stats = menu.isClaw()
				? Component.translatable("gui.arcadecraft.operator.claw_stats", menu.plays(), menu.wins())
				: Component.translatable("gui.arcadecraft.operator.stats", menu.plays(), menu.tickets());
		graphics.drawString(font, stats, 8, 66, ArcadeGui.MUTED, false);
	}

	private void centered(GuiGraphics graphics, Component text, int x, int y, int color) {
		graphics.drawString(font, text, x - font.width(text) / 2, y, color, false);
	}
}
