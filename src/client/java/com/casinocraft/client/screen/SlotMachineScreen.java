package com.casinocraft.client.screen;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.Footprint;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.client.ClientState;
import com.casinocraft.client.MachineCamera;
import com.casinocraft.currency.Money;
import com.casinocraft.game.slot.Paylines;
import com.casinocraft.game.slot.ReelMotion;
import com.casinocraft.game.slot.SlotReels;
import com.casinocraft.game.slot.SlotSymbol;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import java.util.List;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Inventory;
import org.jspecify.annotations.Nullable;

/** Slot machine controls: bet, lines, automatic play and the pay table. */
public final class SlotMachineScreen extends MachineScreen {
	private static final Identifier SYMBOLS = CasinoCraft.id("textures/gui/slot_symbols.png");
	private static final Identifier TABLE = CasinoCraft.id("panel_green");
	private static final int TABLE_WIDTH = 300;
	private static final int TABLE_HEIGHT = 150;

	private final CoinShower shower = new CoinShower();
	private boolean auto;
	private boolean showTable;
	private int celebratedSpin = -1;
	private @Nullable SpriteButton spinButton;

	public SlotMachineScreen(MachineMenu menu, Inventory inventory, Component title) {
		super(menu, title);
	}

	private @Nullable SlotMachineBlockEntity slots() {
		return this.menu.machine() instanceof SlotMachineBlockEntity slots ? slots : null;
	}

	@Override
	protected MachineCamera.View view() {
		return view(7.6, 20.3, 3, 7.6, 20.3, -1, 7.6, 21.3, -16, 17.5, 16.2);
	}

	@Override
	protected void addControls(int x, int y) {
		this.stepper(x, y, -1, true);
		this.stepper(x + 84, y, 1, true);
		this.stepper(x, y + 16, -1, false);
		this.stepper(x + 84, y + 16, 1, false);
		this.addRenderableWidget(new SpriteButton(x, y + 32, 32, 14, SpriteButton.Style.BLUE, Component.translatable("gui.casinocraft.slot.pays"),
			shift -> this.showTable = !this.showTable));
		this.addRenderableWidget(new SpriteButton(x + 33, y + 32, 32, 14, SpriteButton.Style.GOLD, Component.translatable("gui.casinocraft.slot.max"),
			shift -> this.maxBet()));
		this.addRenderableWidget(new SpriteButton(x + 66, y + 32, 32, 14, SpriteButton.Style.GREEN, Component.translatable("gui.casinocraft.slot.auto"),
			shift -> this.auto = !this.auto).label(() -> Component.translatable("gui.casinocraft.slot.auto").withColor(this.auto ? 0xFFFF80 : 0xFFFFFF))
			.tooltip(Component.translatable("gui.casinocraft.slot.auto.tooltip")));
		this.spinButton = this.addRenderableWidget(new SpriteButton(x, y + 47, 98, 16, SpriteButton.Style.RED, Component.translatable("gui.casinocraft.slot.spin"),
			shift -> this.primaryAction()).tooltip(Component.translatable("gui.casinocraft.slot.spin.tooltip")));
	}

	private void stepper(int x, int y, int step, boolean lines) {
		this.addRenderableWidget(new SpriteButton(x, y, 14, 14, SpriteButton.Style.DARK, Component.literal(step < 0 ? "-" : "+"), shift -> {
			if (lines) {
				this.send(MachineAction.SLOT_SET_LINES, Mth.clamp(this.lines() + step, 1, Paylines.COUNT), 0);
			} else {
				this.send(MachineAction.SLOT_SET_BET, Mth.clamp(this.betIndex() + step, 0, ClientState.rules().lineBets().size() - 1), 0);
			}
		}));
	}

	private void maxBet() {
		this.send(MachineAction.SLOT_SET_LINES, Paylines.COUNT, 0);
		this.send(MachineAction.SLOT_SET_BET, ClientState.rules().lineBets().size() - 1, 0);
	}

	private int lines() {
		return (int) this.menu.get(MenuData.SLOT_LINES);
	}

	private int betIndex() {
		return (int) this.menu.get(MenuData.SLOT_LINE_BET);
	}

	private long lineBet() {
		List<Integer> bets = ClientState.rules().lineBets();
		return bets.get(Mth.clamp(this.betIndex(), 0, bets.size() - 1));
	}

	private long totalBet() {
		return this.lineBet() * this.lines();
	}

	@Override
	protected void primaryAction() {
		SlotMachineBlockEntity slots = this.slots();
		if (slots != null && !slots.isSpinning()) {
			this.showTable = false;
			this.send(MachineAction.SLOT_SPIN, 0, 0);
		}
	}

	@Override
	public void tick() {
		super.tick();
		SlotMachineBlockEntity slots = this.slots();
		if (slots == null) {
			return;
		}
		if (this.spinButton != null) {
			this.spinButton.active = !slots.isSpinning();
		}
		float sinceStop = slots.spinTime(0) - ReelMotion.duration(slots.stops());
		if (sinceStop >= 0 && sinceStop < 5 && this.celebratedSpin != slots.spinCount()) {
			this.celebratedSpin = slots.spinCount();
			if (this.isBigWin(slots)) {
				this.shower.start(slots.hitJackpot() ? 500 : 90);
			}
		}
		this.shower.tick(this.width, this.height);
		if (this.auto && !slots.isSpinning()) {
			if (this.menu.get(MenuData.CREDIT) < this.totalBet()) {
				this.auto = false;
			} else if (sinceStop > (slots.hitJackpot() ? 260 : this.isBigWin(slots) ? 120 : slots.shownWin() > 0 ? 45 : 12) && this.ticks % 4 == 0) {
				this.send(MachineAction.SLOT_SPIN, 0, 0);
			}
		}
	}

	private boolean isBigWin(SlotMachineBlockEntity slots) {
		return slots.shownWin() >= SlotMachineBlockEntity.BIG_WIN * slots.spinLineBet() * slots.spinLines();
	}

	@Override
	protected void renderGame(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		SlotMachineBlockEntity slots = this.slots();
		if (slots == null) {
			return;
		}
		float sinceStop = slots.spinTime(partialTick) - ReelMotion.duration(slots.stops());
		long lastWin = this.menu.get(MenuData.LAST_WIN);
		double counted = Mth.clamp(sinceStop / Mth.clamp(lastWin, 12, 60), 0, 1);
		this.display(graphics, 0, "gui.casinocraft.credit", this.menu.get(MenuData.CREDIT), LED_GREEN);
		this.display(graphics, 1, "gui.casinocraft.slot.total", this.totalBet(), LED_AMBER);
		this.display(graphics, 2, "gui.casinocraft.win", Math.round(lastWin * counted), LED_RED);

		int x = this.panelX + 212;
		int y = this.panelY + 6;
		graphics.drawCenteredString(this.font, Component.translatable("gui.casinocraft.slot.lines").append(" " + this.lines()), x + 49, y + 3, 0xFFFFFFFF);
		Component bet = Component.translatable("gui.casinocraft.slot.line_bet").append(" ").append(Money.text(this.lineBet()));
		float scale = Math.min(1, 66F / this.font.width(bet));
		graphics.pose().pushMatrix();
		graphics.pose().translate(x + 49, y + 23);
		graphics.pose().scale(scale, scale);
		graphics.drawCenteredString(this.font, bet, 0, -4, 0xFFFFFFFF);
		graphics.pose().popMatrix();

		if (this.showTable) {
			this.renderTable(graphics);
		} else if (sinceStop >= 0 && sinceStop < 110 && this.isBigWin(slots)) {
			this.renderBigWin(graphics, slots, sinceStop);
		}
		this.shower.render(graphics, partialTick);
	}

	private void renderBigWin(GuiGraphics graphics, SlotMachineBlockEntity slots, float time) {
		Component title = Component.translatable(slots.hitJackpot() ? "gui.casinocraft.slot.jackpot_win" : "gui.casinocraft.slot.big_win");
		float pop = Math.min(time / 6, 1);
		float scale = (2.6F + 0.15F * Mth.sin(time * 0.5F)) * pop;
		int alpha = (int) (255 * Mth.clamp((110 - time) / 12, 0.05F, 1));
		graphics.nextStratum();
		graphics.pose().pushMatrix();
		// Above the reels, which show what was won.
		graphics.pose().translate(this.width / 2F, 20);
		graphics.pose().scale(scale, scale);
		int width = this.font.width(title);
		for (int[] offset : new int[][] {{-1, 0}, {1, 0}, {0, -1}, {0, 1}}) {
			graphics.drawString(this.font, title, -width / 2 + offset[0], -4 + offset[1], alpha << 24 | 0x5A1200, false);
		}
		graphics.drawString(this.font, title, -width / 2, -4, alpha << 24 | 0xFFE36B, false);
		graphics.pose().popMatrix();
	}

	/** Prizes for the current bet per line, so nobody has to multiply. */
	private void renderTable(GuiGraphics graphics) {
		int x = (this.width - TABLE_WIDTH) / 2;
		int y = Math.max((this.panelY - TABLE_HEIGHT) / 2 + 6, 2);
		graphics.nextStratum();
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, TABLE, x, y, TABLE_WIDTH, TABLE_HEIGHT);
		graphics.drawCenteredString(this.font, Component.translatable("gui.casinocraft.slot.paytable"), this.width / 2, y + 7, GOLD);
		int entry = 0;
		SlotSymbol[] symbols = SlotSymbol.values();
		for (int i = symbols.length - 1; i >= 0; i--) {
			SlotSymbol symbol = symbols[i];
			int column = entry % 5;
			int row = entry / 5;
			entry++;
			int cellX = x + 9 + column * 57;
			int cellY = y + 19 + row * 42;
			graphics.blit(RenderPipelines.GUI_TEXTURED, SYMBOLS, cellX, cellY + 6, symbol.ordinal() * 26F, 0, 26, 26, 260, 26);
			for (int count = SlotReels.REELS; count >= 2; count--) {
				boolean jackpot = symbol == SlotSymbol.CROWN && count == SlotReels.REELS;
				long pay = symbol.pay(count) * (symbol == SlotSymbol.CROWN ? this.totalBet() : this.lineBet());
				if (pay > 0 || jackpot) {
					Component text = Component.literal(count + "× ").withColor(0xB8C4B8)
						.append(jackpot ? Component.translatable("gui.casinocraft.jackpot").withColor(0xFFD75E) : Money.text(pay));
					this.fittedText(graphics, text, cellX + 28, cellY + (SlotReels.REELS - count) * 9 + 1, 29);
				}
			}
		}
		Component[] notes = {
			Component.translatable("gui.casinocraft.slot.paytable.note"),
			Component.translatable("gui.casinocraft.slot.paytable.wild"),
			Component.translatable("gui.casinocraft.slot.paytable.scatter"),
			Component.translatable("gui.casinocraft.slot.paytable.jackpot", Money.text(ClientState.rules().jackpotFullBet()))
		};
		for (int i = 0; i < notes.length; i++) {
			this.smallText(graphics, notes[i], this.width / 2F, y + 107 + i * 9, 0xFFE8E2C8, true);
		}
	}

	private void fittedText(GuiGraphics graphics, Component text, int x, int y, int maxWidth) {
		float scale = Math.min(0.75F, (float) maxWidth / this.font.width(text));
		graphics.pose().pushMatrix();
		graphics.pose().translate(x, y + 3);
		graphics.pose().scale(scale, scale);
		graphics.drawString(this.font, text, 0, -4, 0xFFFFFFFF, false);
		graphics.pose().popMatrix();
	}

	@Override
	protected boolean clickMachine(double mouseX, double mouseY, int button) {
		if (this.showTable) {
			this.showTable = false;
			return true;
		}
		// The lever swings in a plane parallel to the right side; its ball is level with the reel window.
		Footprint.Point lever = this.pick(mouseX, mouseY, false, 8);
		Footprint.Point deck = this.pick(mouseX, mouseY, false, 2);
		if (lever != null && lever.inside(13.8, 13.5, 17, 24.5) || deck != null && deck.inside(9.6, 13.1, 13, 14.2)) {
			this.primaryAction();
			return true;
		}
		return false;
	}
}
