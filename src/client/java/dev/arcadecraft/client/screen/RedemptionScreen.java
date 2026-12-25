package dev.arcadecraft.client.screen;

import dev.arcadecraft.config.PrizeOffer;
import dev.arcadecraft.menu.RedemptionMenu;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModItems;
import java.util.List;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;

/** Prize counter: pick a prize on the left, feed tickets and redeem on the right. */
public final class RedemptionScreen extends AbstractContainerScreen<RedemptionMenu> {
	private static final int ACCENT = 0xFF36D4D0;
	private static final int GRID_X = 8;
	private static final int GRID_Y = 18;
	private static final int COLUMNS = 6;
	private static final int ROWS = 4;
	private static final int CELL_WIDTH = 27;
	private static final int CELL_HEIGHT = 27;
	private static final int SCROLL_X = GRID_X + COLUMNS * CELL_WIDTH + 2;
	private static final int SIDE_CENTER = RedemptionMenu.TICKET_X + 8;

	private final ItemStack ticketIcon = new ItemStack(ModItems.ARCADE_TICKET);
	private int selected = -1;
	private int scrollRow;
	private boolean draggingScrollbar;
	private ArcadeGui.@Nullable NeonButton redeem;

	public RedemptionScreen(RedemptionMenu menu, Inventory inventory, Component title) {
		super(menu, inventory, title);
		imageWidth = 236;
		imageHeight = RedemptionMenu.INVENTORY_Y + 83;
		inventoryLabelX = RedemptionMenu.INVENTORY_X;
		inventoryLabelY = RedemptionMenu.INVENTORY_Y - 11;
	}

	@Override
	protected void init() {
		super.init();
		redeem = addRenderableWidget(new ArcadeGui.NeonButton(leftPos + SIDE_CENTER - 24, topPos + 109, 48, 16,
				Component.translatable("gui.arcadecraft.redeem"), ArcadeGui.GREEN, this::redeemSelected));
		containerTick();
	}

	private @Nullable PrizeOffer selectedOffer() {
		List<PrizeOffer> offers = menu.offers();
		return selected >= 0 && selected < offers.size() ? offers.get(selected) : null;
	}

	private void redeemSelected() {
		if (selectedOffer() != null) {
			ClientPlayNetworking.send(new Payloads.RedeemPrize(menu.containerId, selected));
		}
	}

	@Override
	protected void containerTick() {
		PrizeOffer offer = selectedOffer();
		redeem.active = offer != null && menu.balance() >= offer.cost();
	}

	private int maxScroll() {
		return Math.max(0, Mth.positiveCeilDiv(menu.offers().size(), COLUMNS) - ROWS);
	}

	private int offerAt(double mouseX, double mouseY) {
		int column = Mth.floor((mouseX - leftPos - GRID_X) / CELL_WIDTH);
		int row = Mth.floor((mouseY - topPos - GRID_Y) / CELL_HEIGHT);
		int index = (row + scrollRow) * COLUMNS + column;
		return column >= 0 && column < COLUMNS && row >= 0 && row < ROWS && index < menu.offers().size() ? index : -1;
	}

	private boolean overScrollbar(double mouseX, double mouseY) {
		double x = mouseX - leftPos - SCROLL_X;
		double y = mouseY - topPos - GRID_Y;
		return x >= 0 && x < 6 && y >= 0 && y < ROWS * CELL_HEIGHT;
	}

	private void dragScrollbar(double mouseY) {
		double progress = (mouseY - topPos - GRID_Y - 8) / (ROWS * CELL_HEIGHT - 16);
		scrollRow = Mth.clamp((int) Math.round(progress * maxScroll()), 0, maxScroll());
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		int offer = offerAt(event.x(), event.y());
		if (offer >= 0) {
			boolean again = offer == selected && doubleClick;
			selected = offer;
			containerTick();
			if (again && redeem.active) {
				redeemSelected();
			}
			return true;
		}
		if (maxScroll() > 0 && overScrollbar(event.x(), event.y())) {
			draggingScrollbar = true;
			dragScrollbar(event.y());
			return true;
		}
		return super.mouseClicked(event, doubleClick);
	}

	@Override
	public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
		if (draggingScrollbar) {
			dragScrollbar(event.y());
			return true;
		}
		return super.mouseDragged(event, dragX, dragY);
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		draggingScrollbar = false;
		return super.mouseReleased(event);
	}

	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
		if (offerAt(mouseX, mouseY) >= 0 || overScrollbar(mouseX, mouseY)) {
			scrollRow = Mth.clamp(scrollRow - (int) Math.signum(scrollY), 0, maxScroll());
			return true;
		}
		return super.mouseScrolled(mouseX, mouseY, scrollX, scrollY);
	}

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		super.render(graphics, mouseX, mouseY, partialTick);
		int hovered = offerAt(mouseX, mouseY);
		if (hovered >= 0 && menu.getCarried().isEmpty()) {
			graphics.setTooltipForNextFrame(font, menu.offers().get(hovered).prize(), mouseX, mouseY);
		}
		renderTooltip(graphics, mouseX, mouseY);
	}

	@Override
	protected void renderBg(GuiGraphics graphics, float partialTick, int mouseX, int mouseY) {
		ArcadeGui.panel(graphics, leftPos, topPos, imageWidth, imageHeight, ACCENT);
		ArcadeGui.inventorySlots(graphics, leftPos + RedemptionMenu.INVENTORY_X, topPos + RedemptionMenu.INVENTORY_Y);
		ArcadeGui.slot(graphics, leftPos + RedemptionMenu.TICKET_X, topPos + RedemptionMenu.TICKET_Y);

		List<PrizeOffer> offers = menu.offers();
		int hovered = offerAt(mouseX, mouseY);
		for (int cell = 0; cell < ROWS * COLUMNS; cell++) {
			int index = scrollRow * COLUMNS + cell;
			int x = leftPos + GRID_X + cell % COLUMNS * CELL_WIDTH;
			int y = topPos + GRID_Y + cell / COLUMNS * CELL_HEIGHT;
			if (index >= offers.size()) {
				graphics.fill(x, y, x + CELL_WIDTH - 1, y + CELL_HEIGHT - 1, 0x30000000);
				continue;
			}
			PrizeOffer offer = offers.get(index);
			boolean affordable = menu.balance() >= offer.cost();
			graphics.fill(x, y, x + CELL_WIDTH - 1, y + CELL_HEIGHT - 1, index == hovered ? 0xFF2C4A66 : 0xFF1B2440);
			if (index == selected) {
				graphics.renderOutline(x, y, CELL_WIDTH - 1, CELL_HEIGHT - 1, ArcadeGui.GOLD);
			}
			graphics.renderItem(offer.prize(), x + 5, y + 1);
			graphics.renderItemDecorations(font, offer.prize(), x + 5, y + 1);
			String cost = Integer.toString(offer.cost());
			graphics.drawString(font, cost, x + (CELL_WIDTH - font.width(cost)) / 2, y + CELL_HEIGHT - 10, affordable ? ArcadeGui.GOLD : ArcadeGui.RED);
		}
		int track = ROWS * CELL_HEIGHT - 1;
		int scrollX = leftPos + SCROLL_X;
		int scrollY = topPos + GRID_Y;
		graphics.fill(scrollX, scrollY, scrollX + 6, scrollY + track, 0xFF0B0716);
		int thumb = maxScroll() == 0 ? track : Math.max(12, track * ROWS / (ROWS + maxScroll()));
		int offset = maxScroll() == 0 ? 0 : (track - thumb) * scrollRow / maxScroll();
		graphics.fill(scrollX, scrollY + offset, scrollX + 6, scrollY + offset + thumb, maxScroll() == 0 ? 0xFF2A3A50 : ACCENT);
	}

	@Override
	protected void renderLabels(GuiGraphics graphics, int mouseX, int mouseY) {
		graphics.drawString(font, title, titleLabelX, titleLabelY, ACCENT, false);
		graphics.drawString(font, playerInventoryTitle, inventoryLabelX, inventoryLabelY, ArcadeGui.MUTED, false);
		centered(graphics, Component.translatable("gui.arcadecraft.balance"), 18, ArcadeGui.MUTED);
		graphics.renderItem(ticketIcon, SIDE_CENTER - 8, 27);
		centered(graphics, Component.literal(Integer.toString(menu.balance())), 45, ArcadeGui.GOLD);
		PrizeOffer offer = selectedOffer();
		if (offer != null) {
			centered(graphics, Component.translatable("gui.arcadecraft.cost", offer.cost()), 59, menu.balance() >= offer.cost() ? ArcadeGui.GREEN : ArcadeGui.RED);
		}
		centered(graphics, Component.translatable("gui.arcadecraft.insert"), 76, ArcadeGui.TEXT);
	}

	private void centered(GuiGraphics graphics, Component text, int y, int color) {
		graphics.drawString(font, text, SIDE_CENTER - font.width(text) / 2, y, color, false);
	}

	public void setBalance(int balance) {
		menu.setBalance(balance);
		containerTick();
	}
}
