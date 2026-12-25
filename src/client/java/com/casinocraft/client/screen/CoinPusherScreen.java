package com.casinocraft.client.screen;

import com.casinocraft.block.Footprint;
import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.client.ClientState;
import com.casinocraft.client.MachineCamera;
import com.casinocraft.currency.Money;
import com.casinocraft.game.pusher.PusherPhysics;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

/** Coin pusher controls. The chute follows the mouse and every click, or a held button, lets a coin fall. */
public final class CoinPusherScreen extends MachineScreen {
	private static final int DROP_INTERVAL = 5;
	/** Depth of the chute in machine space. */
	private static final double CHUTE_W = 26;

	private double aim;
	private double previousAim;
	private double wantedAim;
	private double sentAim;
	private boolean aimed;
	private boolean holding;
	private int dropTimer;
	private long shownTray = -1;
	private int trayFlash;
	private final CoinShower shower = new CoinShower();
	private @Nullable SpriteButton collectButton;

	public CoinPusherScreen(MachineMenu menu, Inventory inventory, Component title) {
		super(menu, title);
	}

	/** Chute position to draw: the local player sees their own aim without waiting for the server. */
	public static double aim(CoinPusherBlockEntity machine, float partialTick) {
		return Minecraft.getInstance().screen instanceof CoinPusherScreen screen && screen.menu.machine() == machine && screen.aimed
			? Mth.lerp(partialTick, screen.previousAim, screen.aim) : machine.aim(partialTick);
	}

	@Override
	protected MachineCamera.View view() {
		return view(16, 18.1, 3, 16, 18, 0, 16, 30, -22, 30, 19.6);
	}

	@Override
	protected void addControls(int x, int y) {
		this.collectButton = this.addRenderableWidget(new SpriteButton(x, y + 20, 98, 15, SpriteButton.Style.GREEN,
			Component.translatable("gui.casinocraft.pusher.collect"), shift -> this.send(MachineAction.PUSHER_COLLECT, shift ? 1 : 0, 0))
			.tooltip(Component.translatable("gui.casinocraft.pusher.collect.tooltip")));
		this.addRenderableWidget(new SpriteButton(x, y + 37, 98, 25, SpriteButton.Style.RED,
			Component.translatable("gui.casinocraft.pusher.drop"), shift -> this.primaryAction()).tooltip(Component.translatable("gui.casinocraft.pusher.drop.tooltip")));
	}

	private int encodedAim() {
		return (int) Math.round(this.wantedAim * 1000);
	}

	@Override
	protected void primaryAction() {
		if (this.dropTimer <= 0) {
			this.dropTimer = DROP_INTERVAL;
			this.startAiming();
			this.sentAim = this.wantedAim;
			this.send(MachineAction.PUSHER_DROP, this.encodedAim(), 0);
		}
	}

	private void startAiming() {
		if (!this.aimed && this.menu.machine() instanceof CoinPusherBlockEntity machine) {
			this.aimed = true;
			this.aim = machine.aim(1);
			this.previousAim = this.aim;
			this.wantedAim = this.aim;
		}
	}

	private void aimAt(double position) {
		this.startAiming();
		this.wantedAim = Mth.clamp(position, -PusherPhysics.AIM_LIMIT, PusherPhysics.AIM_LIMIT);
	}

	@Override
	protected void refresh() {
		super.refresh();
		long tray = this.menu.get(MenuData.PUSHER_TRAY);
		long gems = this.menu.get(MenuData.PUSHER_EMERALDS) + this.menu.get(MenuData.PUSHER_DIAMONDS);
		if (this.collectButton != null) {
			this.collectButton.active = tray + gems > 0;
		}
		if (this.shownTray >= 0 && tray > this.shownTray) {
			this.trayFlash = 12;
			if (tray - this.shownTray >= 100) {
				this.shower.start(tray - this.shownTray >= 400 ? 400 : 60);
			}
		}
		this.shownTray = tray;
	}

	@Override
	public void tick() {
		super.tick();
		this.dropTimer--;
		this.trayFlash = Math.max(this.trayFlash - 1, 0);
		this.previousAim = this.aim;
		this.aim += (this.wantedAim - this.aim) * 0.55;
		if (this.holding) {
			this.primaryAction();
		}
		if (this.ticks % 3 == 0 && Math.abs(this.wantedAim - this.sentAim) > 0.004) {
			this.sentAim = this.wantedAim;
			this.send(MachineAction.PUSHER_AIM, this.encodedAim(), 0);
		}
		this.shower.tick(this.width, this.height);
	}

	@Override
	public void mouseMoved(double mouseX, double mouseY) {
		super.mouseMoved(mouseX, mouseY);
		this.followMouse(mouseX, mouseY);
	}

	private void followMouse(double mouseX, double mouseY) {
		if (!this.isOverPanel(mouseX, mouseY)) {
			Footprint.Point point = this.pick(mouseX, mouseY, false, CHUTE_W);
			if (point != null) {
				this.aimAt((point.u() - 16) / 16);
			}
		}
	}

	@Override
	protected boolean clickMachine(double mouseX, double mouseY, int button) {
		if (button != GLFW.GLFW_MOUSE_BUTTON_LEFT) {
			return false;
		}
		Footprint.Point tray = this.pick(mouseX, mouseY, false, 3);
		if (tray != null && tray.inside(3, 7, 29, 11.3) && this.collectButton != null && this.collectButton.active) {
			this.send(MachineAction.PUSHER_COLLECT, 0, 0);
			return true;
		}
		this.followMouse(mouseX, mouseY);
		this.primaryAction();
		this.holding = true;
		return true;
	}

	@Override
	public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
		if (this.holding) {
			this.followMouse(event.x(), event.y());
			return true;
		}
		return super.mouseDragged(event, dragX, dragY);
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		this.holding = false;
		return super.mouseReleased(event);
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (event.key() == GLFW.GLFW_KEY_LEFT || event.key() == GLFW.GLFW_KEY_A) {
			this.startAiming();
			this.aimAt(this.wantedAim - 0.06);
			return true;
		}
		if (event.key() == GLFW.GLFW_KEY_RIGHT || event.key() == GLFW.GLFW_KEY_D) {
			this.startAiming();
			this.aimAt(this.wantedAim + 0.06);
			return true;
		}
		return super.keyPressed(event);
	}

	@Override
	protected void renderGame(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		this.display(graphics, 0, "gui.casinocraft.credit", this.menu.get(MenuData.CREDIT), LED_GREEN);
		this.display(graphics, 1, "gui.casinocraft.tray", this.menu.get(MenuData.PUSHER_TRAY), this.trayFlash % 4 > 1 ? 0xFFFFFFFF : LED_AMBER);
		this.display(graphics, 2, "gui.casinocraft.win", this.menu.get(MenuData.LAST_WIN), LED_RED);

		int x = this.panelX + 212;
		int y = this.panelY + 5;
		this.gem(graphics, new ItemStack(Items.EMERALD), this.menu.get(MenuData.PUSHER_EMERALDS), x + 2, y);
		this.gem(graphics, new ItemStack(Items.DIAMOND), this.menu.get(MenuData.PUSHER_DIAMONDS), x + 51, y);
		if (mouseX >= x && mouseX < x + 98 && mouseY >= y && mouseY < y + 18) {
			graphics.setComponentTooltipForNextFrame(this.font, List.of(
				Component.translatable("gui.casinocraft.pusher.prizes").withStyle(ChatFormatting.GOLD),
				Component.translatable("gui.casinocraft.pusher.token", Money.text(ClientState.rules().goldTokenValue())),
				Component.translatable("gui.casinocraft.pusher.gems"),
				Component.translatable("gui.casinocraft.pusher.jackpot_token")), mouseX, mouseY);
		}
		this.shower.render(graphics, partialTick);
	}

	private void gem(GuiGraphics graphics, ItemStack stack, long count, int x, int y) {
		graphics.renderFakeItem(stack, x, y);
		graphics.drawString(this.font, "×" + count, x + 18, y + 5, count > 0 ? 0xFFFFFFFF : 0xFF7A7F8C);
	}
}
