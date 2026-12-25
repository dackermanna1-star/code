package com.casinocraft.client.screen;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.Footprint;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity.Phase;
import com.casinocraft.client.ClientState;
import com.casinocraft.client.MachineCamera;
import com.casinocraft.client.render.RouletteLayout;
import com.casinocraft.currency.Money;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.game.roulette.RouletteWheel;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.Inventory;
import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

/** Roulette controls. Chips are placed directly on the felt with the mouse. */
public final class RouletteScreen extends MachineScreen {
	private static final Identifier[] CHIPS = new Identifier[5];

	static {
		for (int i = 0; i < CHIPS.length; i++) {
			CHIPS[i] = CasinoCraft.id("chip_" + i);
		}
	}

	private int selectedChip;
	private int hoveredSpot = -1;
	private final CoinShower shower = new CoinShower();
	private Phase lastPhase = Phase.BETTING;
	private @Nullable SpriteButton spinButton;
	private @Nullable SpriteButton clearButton;
	private @Nullable SpriteButton rebetButton;

	public RouletteScreen(MachineMenu menu, Inventory inventory, Component title) {
		super(menu, title);
	}

	/** Bet spot the local player points at on this table, or -1. */
	public static int hoveredSpot(RouletteBlockEntity table) {
		return Minecraft.getInstance().screen instanceof RouletteScreen screen && screen.menu.machine() == table ? screen.hoveredSpot : -1;
	}

	private @Nullable RouletteBlockEntity table() {
		return this.menu.machine() instanceof RouletteBlockEntity table ? table : null;
	}

	@Override
	protected MachineCamera.View view() {
		return view(24, 13, 15.6, 24, 17, 10, 24, 56, -7, 46, 31);
	}

	@Override
	protected void addControls(int x, int y) {
		for (int i = 0; i < CHIPS.length; i++) {
			this.addRenderableWidget(new ChipButton(x + i * 20, y - 1, i));
		}
		this.clearButton = this.addRenderableWidget(new SpriteButton(x, y + 21, 48, 14, SpriteButton.Style.DARK,
			Component.translatable("gui.casinocraft.roulette.clear"), shift -> this.send(MachineAction.ROULETTE_CLEAR, 0, 0)));
		this.rebetButton = this.addRenderableWidget(new SpriteButton(x + 50, y + 21, 48, 14, SpriteButton.Style.BLUE,
			Component.translatable("gui.casinocraft.roulette.rebet"), shift -> this.send(MachineAction.ROULETTE_REBET, 0, 0)));
		this.spinButton = this.addRenderableWidget(new SpriteButton(x, y + 37, 98, 25, SpriteButton.Style.RED,
			Component.translatable("gui.casinocraft.roulette.spin"), shift -> this.primaryAction()).label(this::spinLabel));
	}

	private Component spinLabel() {
		RouletteBlockEntity table = this.table();
		if (table != null && table.phase() == Phase.BETTING && this.menu.get(MenuData.ROULETTE_READY) == 1 && table.countdownSeconds() >= 0) {
			return Component.translatable("gui.casinocraft.roulette.waiting").append(" " + table.countdownSeconds());
		}
		return Component.translatable("gui.casinocraft.roulette.spin");
	}

	@Override
	protected void primaryAction() {
		if (this.spinButton != null && this.spinButton.active) {
			this.send(MachineAction.ROULETTE_SPIN, 0, 0);
		}
	}

	@Override
	protected void refresh() {
		super.refresh();
		RouletteBlockEntity table = this.table();
		if (table == null || this.spinButton == null) {
			return;
		}
		boolean betting = table.phase() == Phase.BETTING;
		boolean hasBets = this.menu.get(MenuData.ROULETTE_TOTAL_BET) > 0;
		this.spinButton.active = betting && hasBets && this.menu.get(MenuData.ROULETTE_READY) == 0;
		this.clearButton.active = betting && hasBets;
		this.rebetButton.active = betting && this.menu.get(MenuData.ROULETTE_CAN_REBET) == 1;
		if (this.lastPhase == Phase.SPINNING && table.phase() == Phase.RESULT && this.stake(table, table.number()) > 0) {
			this.shower.start(120);
		}
		this.lastPhase = table.phase();
	}

	@Override
	public void tick() {
		super.tick();
		this.shower.tick(this.width, this.height);
	}

	private long stake(RouletteBlockEntity table, int spot) {
		long[] stakes = table.bets().get(this.minecraft.player.getUUID());
		return stakes == null ? 0 : stakes[spot];
	}

	private int spotAt(double mouseX, double mouseY) {
		if (this.isOverPanel(mouseX, mouseY)) {
			return -1;
		}
		Footprint.Point point = this.pick(mouseX, mouseY, true, RouletteLayout.HEIGHT);
		return point == null ? -1 : RouletteLayout.spotAt(point.u(), point.w());
	}

	@Override
	protected void renderGame(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		RouletteBlockEntity table = this.table();
		if (table == null) {
			return;
		}
		boolean betting = table.phase() == Phase.BETTING;
		this.hoveredSpot = betting ? this.spotAt(mouseX, mouseY) : -1;
		long lastWin = this.menu.get(MenuData.LAST_WIN);
		this.display(graphics, 0, "gui.casinocraft.credit", this.menu.get(MenuData.CREDIT), LED_GREEN);
		this.display(graphics, 1, "gui.casinocraft.roulette.total_bet", this.menu.get(MenuData.ROULETTE_TOTAL_BET), LED_AMBER);
		this.display(graphics, 2, "gui.casinocraft.win", table.phase() == Phase.SPINNING ? 0 : lastWin, LED_RED);

		switch (table.phase()) {
			case SPINNING -> this.banner(graphics, Component.translatable("gui.casinocraft.roulette.closed"), 0xFFFF7A6B);
			case RESULT -> {
				int number = table.number();
				String color = number == 0 ? "green" : RouletteWheel.isRed(number) ? "red" : "black";
				Component result = Component.translatable("gui.casinocraft.roulette.result", number, Component.translatable("gui.casinocraft.roulette.color." + color));
				boolean played = this.menu.get(MenuData.ROULETTE_TOTAL_BET) > 0;
				this.banner(graphics, played && lastWin > 0 ? result.copy().append("  ·  ").append(Component.translatable("gui.casinocraft.roulette.you_win", Money.text(lastWin))) : result,
					number == 0 ? 0xFF4BE38A : RouletteWheel.isRed(number) ? 0xFFFF6B6B : 0xFFFFFFFF);
			}
			case BETTING -> this.banner(graphics, table.countdownSeconds() >= 0
				? Component.translatable("gui.casinocraft.roulette.countdown", table.countdownSeconds()) : Component.translatable("gui.casinocraft.roulette.place"), GOLD);
		}
		this.renderHistory(graphics, table);
		if (this.hoveredSpot >= 0) {
			this.renderSpotTooltip(graphics, table, mouseX, mouseY);
		}
		this.shower.render(graphics, partialTick);
	}

	/** The latest numbers, newest first. */
	private void renderHistory(GuiGraphics graphics, RouletteBlockEntity table) {
		int x = this.panelX + 2;
		int y = this.panelY - 13;
		int size = Math.min(table.history().size(), 10);
		for (int i = 0; i < size; i++) {
			int number = table.history().get(i);
			int color = number == 0 ? 0x0E7A3C : RouletteWheel.isRed(number) ? 0xB3141E : 0x17171C;
			int alpha = (255 - i * 14) << 24;
			graphics.fill(x, y, x + 15, y + 11, alpha | 0xD9A032);
			graphics.fill(x + 1, y + 1, x + 14, y + 10, alpha | color);
			this.smallText(graphics, Component.literal(Integer.toString(number)), x + 7.9F, y + 3, alpha | 0xFFFFFF, true);
			x += 16;
		}
	}

	private void renderSpotTooltip(GuiGraphics graphics, RouletteBlockEntity table, int mouseX, int mouseY) {
		int spot = this.hoveredSpot;
		List<Component> lines = new ArrayList<>();
		lines.add(spotName(spot).copy().withStyle(ChatFormatting.GOLD));
		lines.add(Component.translatable("gui.casinocraft.roulette.pays", RouletteBet.odds(spot)));
		long stake = this.stake(table, spot);
		if (stake > 0) {
			lines.add(Component.translatable("gui.casinocraft.roulette.your_bet", Money.text(stake)));
		}
		lines.add(Component.translatable("gui.casinocraft.roulette.hint").withStyle(ChatFormatting.DARK_GRAY));
		graphics.setComponentTooltipForNextFrame(this.font, lines, mouseX, mouseY);
	}

	private static Component spotName(int spot) {
		String prefix = "gui.casinocraft.roulette.spot.";
		if (RouletteBet.isStraight(spot)) {
			return Component.translatable(prefix + "number", spot);
		}
		if (spot < RouletteBet.COLUMN_1) {
			int dozen = spot - RouletteBet.DOZEN_1;
			return Component.translatable(prefix + "dozen", dozen * 12 + 1, dozen * 12 + 12);
		}
		if (spot < RouletteBet.LOW) {
			return Component.translatable(prefix + "column", spot - RouletteBet.COLUMN_1 + 1);
		}
		return Component.translatable(prefix + new String[] {"low", "even", "red", "black", "odd", "high"}[spot - RouletteBet.LOW]);
	}

	@Override
	protected boolean clickMachine(double mouseX, double mouseY, int button) {
		int spot = this.spotAt(mouseX, mouseY);
		if (spot < 0) {
			return false;
		}
		if (button == GLFW.GLFW_MOUSE_BUTTON_LEFT) {
			this.send(MachineAction.ROULETTE_PLACE, spot, this.selectedChip);
		} else if (button == GLFW.GLFW_MOUSE_BUTTON_RIGHT) {
			this.send(MachineAction.ROULETTE_REMOVE, spot, 0);
		} else {
			return false;
		}
		return true;
	}

	/** Scrolling runs through the chips. */
	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
		this.selectedChip = Math.floorMod(this.selectedChip - (int) Math.signum(scrollY), CHIPS.length);
		return true;
	}

	private final class ChipButton extends SpriteButton {
		private final int chip;

		ChipButton(int x, int y, int chip) {
			super(x, y, 18, 18, Style.DARK, Component.translatable("gui.casinocraft.roulette.chip"), shift -> RouletteScreen.this.selectedChip = chip);
			this.chip = chip;
			List<Integer> values = ClientState.rules().chips();
			if (chip < values.size()) {
				this.setMessage(Money.text(values.get(chip)));
				this.tooltip(Money.text(values.get(chip)));
			}
		}

		@Override
		protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
			boolean selected = RouletteScreen.this.selectedChip == this.chip;
			if (selected || this.isHoveredOrFocused()) {
				graphics.fill(this.getX() - 1, this.getY() - 1, this.getRight() + 1, this.getBottom() + 1, selected ? GOLD : 0x80FFFFFF);
			}
			graphics.blitSprite(RenderPipelines.GUI_TEXTURED, CHIPS[this.chip], this.getX(), this.getY() - (selected ? 1 : 0), 18, 18);
		}
	}
}
