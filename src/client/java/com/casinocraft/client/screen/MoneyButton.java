package com.casinocraft.client.screen;

import com.casinocraft.currency.Denomination;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.world.item.ItemStack;

/** Feeds coins or bills from the player's inventory into the machine and shows how many are left. */
final class MoneyButton extends SpriteButton {
	private final Denomination denomination;
	private final ItemStack icon;
	private int count = -1;

	MoneyButton(int x, int y, int width, int height, Denomination denomination, Action action) {
		super(x, y, width, height, Style.DARK, new ItemStack(denomination.item()).getHoverName(), action);
		this.denomination = denomination;
		this.icon = new ItemStack(denomination.item());
		this.refresh();
	}

	int count() {
		return this.count;
	}

	/** Called once per tick to follow the inventory. */
	void refresh() {
		LocalPlayer player = Minecraft.getInstance().player;
		int now = player == null ? 0 : this.denomination.count(player.getInventory());
		if (now != this.count) {
			this.count = now;
			this.active = now > 0;
			MutableComponent tooltip = this.icon.getHoverName().copy().append(CommonComponents.NEW_LINE);
			this.setTooltip(Tooltip.create(tooltip.append(Component.translatable(now > 0 ? "gui.casinocraft.insert.tooltip" : "gui.casinocraft.insert.none"))));
		}
	}

	@Override
	protected void renderLabel(GuiGraphics graphics) {
		graphics.renderFakeItem(this.icon, this.getX() + (this.getWidth() - 16) / 2, this.getY() + 1);
		Font font = Minecraft.getInstance().font;
		String text = this.count > 999 ? "999+" : Integer.toString(this.count);
		graphics.pose().pushMatrix();
		graphics.pose().translate(this.getX() + this.getWidth() / 2F, this.getY() + this.getHeight() - 7F);
		graphics.pose().scale(0.75F, 0.75F);
		graphics.drawString(font, text, -font.width(text) / 2, 0, this.active ? 0xFFFFFFFF : 0xFF8A8A92);
		graphics.pose().popMatrix();
		if (!this.active) {
			graphics.fill(this.getX() + 1, this.getY() + 1, this.getRight() - 1, this.getBottom() - 1, 0x90101014);
		}
	}
}
