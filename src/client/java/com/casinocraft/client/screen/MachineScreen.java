package com.casinocraft.client.screen;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.Footprint;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.client.ClientConfig;
import com.casinocraft.client.MachineCamera;
import com.casinocraft.currency.Denomination;
import com.casinocraft.currency.Money;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import com.casinocraft.network.MachineActionPayload;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.ChatFormatting;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.MenuAccess;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

/**
 * Interface of a machine: a control panel along the lower edge, while the machine itself fills the rest of the window
 * and reacts to the mouse.
 */
public abstract class MachineScreen extends Screen implements MenuAccess<MachineMenu> {
	protected static final int PANEL_WIDTH = 316;
	protected static final int PANEL_HEIGHT = 74;
	private static final int PANEL_MARGIN = 3;
	private static final int NOTICE_TICKS = 70;
	private static final Identifier PANEL = CasinoCraft.id("panel");
	private static final Identifier INSET = CasinoCraft.id("inset");
	private static final Style LED = Style.EMPTY.withFont(new FontDescription.Resource(CasinoCraft.id("led")));

	protected static final int LED_RED = 0xFFFF4133;
	protected static final int LED_AMBER = 0xFFFFB52E;
	protected static final int LED_GREEN = 0xFF52F56B;
	protected static final int GOLD = 0xFFFFD75E;

	protected final MachineMenu menu;
	private final List<MoneyButton> moneyButtons = new ArrayList<>();
	private @Nullable SpriteButton cashOut;
	private @Nullable Component notice;
	private int noticeTicks;
	protected int ticks;
	protected int panelX;
	protected int panelY;

	protected MachineScreen(MachineMenu menu, Component title) {
		super(title);
		this.menu = menu;
	}

	@Override
	public MachineMenu getMenu() {
		return this.menu;
	}

	/** The area of the machine that has to stay in view. */
	protected abstract MachineCamera.View view();

	/** Adds the game's own controls to the right hand side of the panel, which starts at {@code x}. */
	protected abstract void addControls(int x, int y);

	/** Space, enter and the biggest button do this. */
	protected abstract void primaryAction();

	/** Draws the three displays in the middle of the panel and anything that belongs above it. */
	protected abstract void renderGame(GuiGraphics graphics, int mouseX, int mouseY, float partialTick);

	/** Reacts to a click on the machine itself. */
	protected boolean clickMachine(double mouseX, double mouseY, int button) {
		return false;
	}

	// --- layout ----------------------------------------------------------------------------------------------------------

	@Override
	protected void init() {
		this.panelX = (this.width - PANEL_WIDTH) / 2;
		this.panelY = this.height - PANEL_HEIGHT - PANEL_MARGIN;
		this.moneyButtons.clear();
		for (Denomination denomination : Denomination.values()) {
			int index = denomination.ordinal();
			MoneyButton button = new MoneyButton(this.panelX + 7 + index * 24, this.panelY + 16, 23, 26, denomination,
				shift -> this.insert(index, shift));
			this.moneyButtons.add(this.addRenderableWidget(button));
		}
		this.cashOut = this.addRenderableWidget(new SpriteButton(this.panelX + 7, this.panelY + 47, 95, 19, SpriteButton.Style.GOLD,
			Component.translatable("gui.casinocraft.cash_out"), shift -> this.send(MachineAction.CASH_OUT, 0, 0))
			.tooltip(Component.translatable("gui.casinocraft.cash_out.tooltip")));
		this.addRenderableWidget(new SpriteButton(this.panelX + PANEL_WIDTH - 15, this.panelY - 16, 15, 15, SpriteButton.Style.DARK,
			Component.literal("×"), shift -> this.onClose()).tooltip(Component.translatable("gui.casinocraft.close")));
		this.addControls(this.panelX + 212, this.panelY + 6);
		this.refresh();
		MachineBlockEntity machine = this.menu.machine();
		if (machine != null) {
			MachineCamera.enter(machine, this.view(), (double) (PANEL_HEIGHT + 2 * PANEL_MARGIN) / this.height);
		}
	}

	private void insert(int denomination, boolean all) {
		int count = this.moneyButtons.get(denomination).count();
		if (count > 0) {
			this.send(MachineAction.INSERT, denomination, all ? count : 1);
		}
	}

	protected final void send(MachineAction action, int a, int b) {
		ClientPlayNetworking.send(new MachineActionPayload(this.menu.containerId, action, a, b));
	}

	public void showNotice(Component message) {
		this.notice = message;
		this.noticeTicks = NOTICE_TICKS;
	}

	/** Follows the values sent by the server. Called every tick. */
	protected void refresh() {
		this.moneyButtons.forEach(MoneyButton::refresh);
		if (this.cashOut != null) {
			this.cashOut.active = this.menu.get(MenuData.CREDIT) > 0;
		}
	}

	@Override
	public void tick() {
		super.tick();
		this.ticks++;
		this.noticeTicks = Math.max(this.noticeTicks - 1, 0);
		boolean hurt = this.minecraft.player.hurtTime > 0 && ClientConfig.get().leaveWhenHurt;
		if (!this.minecraft.player.isAlive() || this.menu.machine() == null || this.menu.machine().isRemoved() || hurt) {
			this.onClose();
			return;
		}
		this.refresh();
	}

	@Override
	public void onClose() {
		this.minecraft.player.closeContainer();
		super.onClose();
	}

	@Override
	public void removed() {
		MachineCamera.leave();
		if (this.minecraft.player != null) {
			this.menu.removed(this.minecraft.player);
		}
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	/** The machine stays visible behind the controls. */
	@Override
	public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		graphics.fillGradient(0, this.panelY - 14, this.width, this.height, 0, 0xB0000000);
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, PANEL, this.panelX, this.panelY, PANEL_WIDTH, PANEL_HEIGHT);
		this.smallText(graphics, Component.translatable("gui.casinocraft.insert"), this.panelX + 54, this.panelY + 7, 0xFFD9C48A, true);
	}

	@Override
	public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		super.render(graphics, mouseX, mouseY, partialTick);
		this.renderGame(graphics, mouseX, mouseY, partialTick);
		if (this.notice != null && this.noticeTicks > 0) {
			this.renderNotice(graphics);
		}
		if (mouseX >= this.panelX + 107 && mouseX < this.panelX + 207 && mouseY >= this.panelY + 5 && mouseY < this.panelY + 25) {
			graphics.setComponentTooltipForNextFrame(this.font, this.recordTooltip(), mouseX, mouseY);
		}
	}

	private void renderNotice(GuiGraphics graphics) {
		int width = this.font.width(this.notice) + 14;
		int alpha = Math.min(this.noticeTicks * 25, 255);
		int x = (this.width - width) / 2;
		int y = this.panelY - 19;
		graphics.nextStratum();
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, INSET, x, y, width, 15, alpha << 24 | 0xFFFFFF);
		if (alpha > 8) {
			graphics.drawString(this.font, this.notice, x + 7, y + 4, alpha << 24 | 0xFFFFFF);
		}
	}

	private List<Component> recordTooltip() {
		long net = this.menu.get(MenuData.WON) - this.menu.get(MenuData.WAGERED);
		Component netText = Component.literal((net < 0 ? "-" : "+") + Money.format(Math.abs(net))).withStyle(net < 0 ? ChatFormatting.RED : ChatFormatting.GREEN);
		List<Component> lines = new ArrayList<>();
		lines.add(Component.translatable("gui.casinocraft.stats").withStyle(ChatFormatting.GOLD));
		lines.add(Component.translatable("gui.casinocraft.stats.wagered", Money.text(this.menu.get(MenuData.WAGERED))));
		lines.add(Component.translatable("gui.casinocraft.stats.won", Money.text(this.menu.get(MenuData.WON))));
		lines.add(Component.translatable("gui.casinocraft.stats.net", netText));
		lines.add(Component.translatable("gui.casinocraft.stats.biggest", Money.text(this.menu.get(MenuData.BIGGEST_WIN))));
		lines.add(Component.translatable("gui.casinocraft.stats.jackpots", this.menu.get(MenuData.JACKPOTS)));
		return lines;
	}

	// --- drawing helpers ---------------------------------------------------------------------------------------------------

	/** One of the three displays in the middle of the panel. */
	protected final void display(GuiGraphics graphics, int row, String key, long amount, int color) {
		int x = this.panelX + 107;
		int y = this.panelY + 5 + row * 22;
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, INSET, x, y, 100, 20);
		this.smallText(graphics, Component.translatable(key), x + 6, y + 7, 0xFF9AA0AE, false);
		this.led(graphics, amount, x + 95, y + 4, 62, color);
	}

	/** Seven-segment digits, right aligned at {@code right} and never wider than {@code maxWidth}. */
	protected final void led(GuiGraphics graphics, long amount, int right, int y, int maxWidth, int color) {
		Component text = Component.literal(Money.format(amount)).withStyle(LED);
		int width = this.font.width(text);
		float scale = Math.min(1, (float) maxWidth / width);
		graphics.pose().pushMatrix();
		graphics.pose().translate(right, y + 6);
		graphics.pose().scale(scale, scale);
		// The digits are taller than the default font, whose baseline they share.
		graphics.drawString(this.font, text, -width, -3, color, false);
		graphics.pose().popMatrix();
	}

	protected final void smallText(GuiGraphics graphics, Component text, float x, float y, int color, boolean centered) {
		graphics.pose().pushMatrix();
		graphics.pose().translate(x, y);
		graphics.pose().scale(0.75F, 0.75F);
		graphics.drawString(this.font, text, centered ? -this.font.width(text) / 2 : 0, 0, color, false);
		graphics.pose().popMatrix();
	}

	/** Text on a dark plate at the upper edge of the window. */
	protected final void banner(GuiGraphics graphics, Component text, int color) {
		int width = Math.max(this.font.width(text) + 24, 120);
		int x = (this.width - width) / 2;
		graphics.blitSprite(RenderPipelines.GUI_TEXTURED, PANEL, x, 4, width, 20);
		graphics.drawCenteredString(this.font, text, this.width / 2, 10, color);
	}

	protected static MachineCamera.View view(double focusU, double focusV, double focusW, double startU, double startV, double startW,
		double eyeU, double eyeV, double eyeW, double width, double height) {
		return new MachineCamera.View(new Vec3(focusU, focusV, focusW), new Vec3(startU, startV, startW), new Vec3(eyeU, eyeV, eyeW), width, height);
	}

	// --- input -----------------------------------------------------------------------------------------------------------

	protected final boolean isOverPanel(double mouseX, double mouseY) {
		return mouseY >= this.panelY && mouseX >= this.panelX && mouseX < this.panelX + PANEL_WIDTH;
	}

	/**
	 * Point where the line of sight through the mouse cursor crosses a plane of the machine, in machine space.
	 *
	 * @param horizontal whether the plane is a height ({@code v = level}) or a depth ({@code w = level})
	 */
	protected final Footprint.@Nullable Point pick(double mouseX, double mouseY, boolean horizontal, double level) {
		MachineBlockEntity machine = this.menu.machine();
		if (machine == null) {
			return null;
		}
		MachineCamera.Ray ray = MachineCamera.ray(mouseX, mouseY);
		Footprint.Point from = machine.toMachine(ray.origin());
		Footprint.Point to = machine.toMachine(ray.origin().add(ray.direction()));
		double start = horizontal ? from.v() : from.w();
		double change = (horizontal ? to.v() : to.w()) - start;
		double distance = (level - start) / change;
		if (Math.abs(change) < 1.0E-6 || distance < 0) {
			return null;
		}
		return new Footprint.Point(Mth.lerp(distance, from.u(), to.u()), Mth.lerp(distance, from.v(), to.v()), Mth.lerp(distance, from.w(), to.w()));
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		if (super.mouseClicked(event, doubleClick)) {
			// Buttons would otherwise keep the focus and swallow the next press of the space bar.
			this.clearFocus();
			this.setDragging(true);
			return true;
		}
		return !this.isOverPanel(event.x(), event.y()) && this.clickMachine(event.x(), event.y(), event.button());
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		boolean enter = event.key() == GLFW.GLFW_KEY_ENTER || event.key() == GLFW.GLFW_KEY_KP_ENTER;
		if (event.key() == GLFW.GLFW_KEY_SPACE || enter && this.getFocused() == null) {
			this.primaryAction();
			return true;
		}
		if (super.keyPressed(event)) {
			return true;
		}
		if (this.minecraft.options.keyInventory.matches(event)) {
			this.onClose();
			return true;
		}
		return false;
	}
}
