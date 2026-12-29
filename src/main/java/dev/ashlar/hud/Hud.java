package dev.ashlar.hud;

import org.jspecify.annotations.Nullable;

import dev.ashlar.Ashlar;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.TextTone;
import dev.ashlar.draw.UiFont;
import dev.ashlar.hud.HudPlacements.Frame;
import dev.ashlar.mixin.GuiAccessor;
import dev.ashlar.mixin.GuiCrosshairInvoker;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElement;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.AttackIndicatorStatus;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.debug.DebugScreenEntries;
import net.minecraft.client.gui.contextualbar.ContextualBarRenderer;
import net.minecraft.client.gui.contextualbar.ExperienceBarRenderer;
import net.minecraft.client.gui.contextualbar.JumpableVehicleBarRenderer;
import net.minecraft.client.gui.contextualbar.LocatorBarRenderer;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.GameType;

/**
 * Replaces the vanilla HUD elements one by one.
 *
 * <p>Every element keeps its vanilla id and drawing order, so other mods can still hide, wrap or
 * attach to it. If the HUD is switched off, or an element is in a state this mod does not know, the
 * vanilla element runs instead.
 */
public final class Hud {
	private static final Hud INSTANCE = new Hud();

	private final HudState state = new HudState();
	private final VitalsView vitals = new VitalsView();
	private final HotbarView hotbar = new HotbarView();
	private final ItemNameView itemName = new ItemNameView();
	private final EffectsView effects = new EffectsView();
	private final EquipmentView equipment = new EquipmentView();
	private final ScoreboardView scoreboard = new ScoreboardView();
	private final CrosshairView crosshair = new CrosshairView();

	private Frame frame = new Frame(320.0F, 240.0F, 1, true, 0.0F, 0.0F);
	private boolean available;
	private boolean editing;
	private long now;

	private Hud() {
	}

	/** Draws one part in local coordinates. */
	@FunctionalInterface
	private interface Painter {
		void paint(Canvas canvas);
	}

	public static void register() {
		INSTANCE.registerElements();
		ClientTickEvents.END_CLIENT_TICK.register(INSTANCE::tick);
		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> client.execute(INSTANCE::reset));
	}

	private void registerElements() {
		HudElementRegistry.addFirst(Ashlar.id("frame"), (graphics, delta) -> this.beginFrame(graphics));
		replace(VanillaHudElements.CROSSHAIR, this::drawCrosshair);
		replace(VanillaHudElements.HOTBAR, this::drawHotbar);
		replace(VanillaHudElements.INFO_BAR, this::drawInfoBar);
		replace(VanillaHudElements.EXPERIENCE_LEVEL, this::drawLevel);
		replaceVital(VanillaHudElements.HEALTH_BAR, HudPart.HEALTH, canvas -> this.vitals.drawHealth(canvas, this.state, this.now));
		replaceVital(VanillaHudElements.ARMOR_BAR, HudPart.HEALTH, canvas -> this.vitals.drawArmor(canvas, this.state, this.now));
		replaceVital(VanillaHudElements.FOOD_BAR, HudPart.HUNGER, canvas -> this.vitals.drawFood(canvas, this.state, this.now));
		replaceVital(VanillaHudElements.AIR_BAR, HudPart.HUNGER, canvas -> this.vitals.drawAir(canvas, this.state, this.now));
		replaceVital(VanillaHudElements.MOUNT_HEALTH, HudPart.HUNGER, canvas -> this.vitals.drawMount(canvas, this.state, this.now));
		replace(VanillaHudElements.HELD_ITEM_TOOLTIP, this::drawItemName);
		replace(VanillaHudElements.STATUS_EFFECTS, this::drawEffects);
		replace(VanillaHudElements.BOSS_BAR, this::drawBossBars);
		replace(VanillaHudElements.SCOREBOARD, this::drawScoreboard);
		HudElementRegistry.attachElementAfter(VanillaHudElements.STATUS_EFFECTS, Ashlar.id("equipment"), (graphics, delta) -> this.drawEquipment(graphics));
	}

	/** Returns false to let the vanilla element draw. */
	@FunctionalInterface
	private interface Replacement {
		boolean draw(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla);
	}

	private void replace(Identifier id, Replacement replacement) {
		HudElementRegistry.replaceElement(id, vanilla -> (graphics, delta) -> {
			if (!this.editing && !replacement.draw(graphics, delta, vanilla)) {
				vanilla.render(graphics, delta);
			}
		});
	}

	private void replaceVital(Identifier id, HudPart part, Painter painter) {
		replace(id, (graphics, delta, vanilla) -> {
			if (!this.available) {
				return false;
			}

			this.paint(graphics, part, HudPlacements.VITALS_WIDTH, HudPlacements.VITALS_HEIGHT, painter);
			return true;
		});
	}

	// ----------------------------------------------------------------- lifecycle

	private void reset() {
		this.available = false;
		this.vitals.reset();
		this.hotbar.reset();
		this.effects.reset();
	}

	private void tick(Minecraft minecraft) {
		LocalPlayer player = minecraft.player;

		if (player == null || minecraft.level == null || !AshlarConfig.HUD.on()) {
			return;
		}

		this.effects.tick(player, minecraft.level.tickRateManager().tickrate());
		this.equipment.tick(player);
		this.scoreboard.tick(minecraft, minecraft.font);

		if (this.state.survival && player == minecraft.getCameraEntity()) {
			this.vitals.playBubbleSound(player, this.state);
		}
	}

	private void beginFrame(GuiGraphics graphics) {
		Minecraft minecraft = Minecraft.getInstance();
		this.now = System.nanoTime();
		Player player = minecraft.getCameraEntity() instanceof Player camera ? camera : null;
		this.available = AshlarConfig.HUD.on() && player != null;

		if (this.available) {
			this.state.fill(minecraft, player);

			if (!player.isAlive()) {
				this.vitals.reset();
			}

			boolean chargeInHotbar = minecraft.options.attackIndicator().get() == AttackIndicatorStatus.HOTBAR;
			this.frame = this.frame(graphics, minecraft, HotbarView.rightExtra(this.state, player.getOffhandItem(), chargeInHotbar));
		}
	}

	private Frame frame(GuiGraphics graphics, Minecraft minecraft, float hotbarRightExtra) {
		return new Frame(graphics.guiWidth(), graphics.guiHeight(), minecraft.getWindow().getGuiScale(), this.state.survival, minecraft.isDemo() ? 15.0F : 0.0F, hotbarRightExtra);
	}

	/** Opens the transform, font and scale of a part, and draws it unless the player has hidden it. */
	private void paint(GuiGraphics graphics, HudPart part, float width, float height, Painter painter) {
		if (HudPlacements.get(part).visible() || this.editing) {
			Bounds bounds = HudPlacements.resolve(part, this.frame, width, height);
			this.paintAt(graphics, bounds, true, painter);
		}
	}

	private void paintAt(GuiGraphics graphics, Bounds bounds, boolean interfaceFont, Painter painter) {
		graphics.pose().pushMatrix();
		graphics.pose().translate(bounds.x, bounds.y);
		graphics.pose().scale(bounds.scale, bounds.scale);
		UiFont.setElementScale(bounds.scale);
		TextTone.Mode tone = TextTone.use(TextTone.Mode.OFF);

		// Boss bars and scoreboards show server content, which may rely on the metrics of the game's font.
		int outerFont = UiFont.suspend();

		if (interfaceFont) {
			UiFont.push();
		}

		try (Canvas canvas = Canvas.on(graphics)) {
			painter.paint(canvas);
		} finally {
			UiFont.resume(outerFont);
			TextTone.restore(tone);
			UiFont.setElementScale(1.0F);
			graphics.pose().popMatrix();
		}
	}

	// ------------------------------------------------------------------ elements

	private boolean drawCrosshair(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		if (CrosshairView.activeStyle() == null) {
			return false;
		}

		Minecraft minecraft = Minecraft.getInstance();
		boolean shown = minecraft.options.getCameraType().isFirstPerson() && !minecraft.debugEntries.isCurrentlyEnabled(DebugScreenEntries.THREE_DIMENSIONAL_CROSSHAIR)
				&& (minecraft.gameMode == null || minecraft.gameMode.getPlayerMode() != GameType.SPECTATOR
						|| ((GuiCrosshairInvoker) minecraft.gui).ashlar$showsForSpectator(minecraft.hitResult));

		if (shown) {
			graphics.nextStratum();
			this.crosshair.draw(graphics, minecraft);
		}

		return true;
	}

	private boolean drawHotbar(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		Minecraft minecraft = Minecraft.getInstance();

		if (!this.available || !(minecraft.getCameraEntity() instanceof Player player)) {
			return false;
		}

		float charge = minecraft.options.attackIndicator().get() == AttackIndicatorStatus.HOTBAR && minecraft.player != null
				? minecraft.player.getAttackStrengthScale(0.0F) : 1.0F;
		float partialTick = delta.getGameTimeDeltaPartialTick(false);
		this.paint(graphics, HudPart.HOTBAR, HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT,
				canvas -> this.hotbar.drawSlots(canvas, this.state, player, partialTick, charge));
		return true;
	}

	private boolean drawInfoBar(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		Minecraft minecraft = Minecraft.getInstance();
		LocalPlayer player = minecraft.player;

		if (!this.available || player == null) {
			return false;
		}

		ContextualBarRenderer bar = ((GuiAccessor) minecraft.gui).ashlar$infoBar().getValue();
		Painter painter;

		if (bar == ContextualBarRenderer.EMPTY) {
			return true;
		} else if (bar instanceof ExperienceBarRenderer) {
			if (player.getXpNeededForNextLevel() <= 0) {
				return true;
			}

			painter = canvas -> this.hotbar.drawExperience(canvas, player.experienceProgress, player.experienceLevel, this.now);
		} else if (bar instanceof JumpableVehicleBarRenderer) {
			painter = canvas -> this.hotbar.drawJump(canvas, player);
		} else if (bar instanceof LocatorBarRenderer) {
			painter = this.hotbar::drawLocator;
		} else {
			return false;
		}

		this.paint(graphics, HudPart.HOTBAR, HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT, painter);
		return true;
	}

	private boolean drawLevel(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		LocalPlayer player = Minecraft.getInstance().player;

		if (!this.available || player == null) {
			return false;
		}

		this.paint(graphics, HudPart.HOTBAR, HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT,
				canvas -> this.hotbar.drawLevel(canvas, player.experienceLevel, this.now));
		return true;
	}

	private boolean drawItemName(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		if (!this.available) {
			return false;
		}

		GuiAccessor gui = (GuiAccessor) Minecraft.getInstance().gui;
		ItemStack stack = gui.ashlar$itemNameStack();
		int timer = gui.ashlar$itemNameTimer();

		if (timer > 0 && !stack.isEmpty()) {
			this.paintItemName(graphics, stack, ItemNameView.opacity(timer - delta.getGameTimeDeltaPartialTick(false)));
		}

		return true;
	}

	private void paintItemName(GuiGraphics graphics, ItemStack stack, float opacity) {
		UiFont.push();

		try {
			this.itemName.prepare(stack);
		} finally {
			UiFont.pop();
		}

		this.paint(graphics, HudPart.ITEM_NAME, this.itemName.width(), ItemNameView.HEIGHT, canvas -> this.itemName.draw(canvas, opacity));
	}

	private boolean drawEffects(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		if (!this.available) {
			return false;
		}

		if (!this.effects.isEmpty() && !EffectsView.shownByScreen(Minecraft.getInstance())) {
			this.paintEffects(graphics);
		}

		return true;
	}

	private void paintEffects(GuiGraphics graphics) {
		this.paint(graphics, HudPart.EFFECTS, this.effects.width(), this.effects.height(), canvas -> {
			Bounds bounds = HudPlacements.bounds(HudPart.EFFECTS);
			this.effects.draw(canvas, bounds.centerX() > this.frame.width() / 2.0F);
		});
	}

	private void drawEquipment(GuiGraphics graphics) {
		if (this.available && !this.editing && this.state.survival && !this.equipment.isEmpty()) {
			this.paint(graphics, HudPart.EQUIPMENT, this.equipment.width(), this.equipment.height(), this.equipment::draw);
		}
	}

	private boolean drawScoreboard(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		if (!this.available) {
			return false;
		}

		if (!this.scoreboard.isEmpty() && HudPlacements.get(HudPart.SCOREBOARD).visible()) {
			graphics.nextStratum();
			this.paintScoreboard(graphics);
		}

		return true;
	}

	private void paintScoreboard(GuiGraphics graphics) {
		Bounds bounds = HudPlacements.resolve(HudPart.SCOREBOARD, this.frame, this.scoreboard.width(), this.scoreboard.height());
		this.paintAt(graphics, bounds, false, canvas -> this.scoreboard.draw(canvas, Minecraft.getInstance().font));
	}

	private static final float BOSS_BAR_WIDTH = 182.0F;
	private static final float BOSS_BAR_HEIGHT = 17.0F;
	private static final float BOSS_BAR_TOP = 3.0F;

	/** Boss bars keep the vanilla renderer (servers style them heavily) and are only moved and scaled. */
	private boolean drawBossBars(GuiGraphics graphics, DeltaTracker delta, HudElement vanilla) {
		if (!this.available) {
			return false;
		}

		if (HudPlacements.get(HudPart.BOSS_BARS).visible()) {
			Bounds bounds = HudPlacements.resolve(HudPart.BOSS_BARS, this.frame, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT);
			this.paintAt(graphics, bounds, false, canvas -> {
				graphics.pose().translate(-(graphics.guiWidth() / 2 - 91), -BOSS_BAR_TOP);
				vanilla.render(graphics, delta);
			});
		}

		return true;
	}

	/** Moves drawing code that assumes the vanilla information bar position to where the bar is now. */
	public static boolean alignLocator(GuiGraphics graphics) {
		if (!INSTANCE.available || INSTANCE.editing) {
			return false;
		}

		Bounds bounds = HudPlacements.resolve(HudPart.HOTBAR, INSTANCE.frame, HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT);
		graphics.pose().pushMatrix();
		graphics.pose().translate(bounds.centerX(), bounds.y + (HotbarView.BAR_Y - 1) * bounds.scale);
		graphics.pose().scale(bounds.scale, bounds.scale);
		graphics.pose().translate(-graphics.guiWidth() / 2.0F, -(graphics.guiHeight() - 29.0F));
		return true;
	}

	// -------------------------------------------------------------------- editor

	/** While the editor is open the live HUD steps aside for the editor's sample. */
	public static void setEditing(boolean editing) {
		INSTANCE.editing = editing;

		if (!editing) {
			INSTANCE.reset();
		}
	}

	public static Frame editorFrame() {
		return INSTANCE.frame;
	}

	/** Draws every part with sample values. */
	public static void drawEditorSample(GuiGraphics graphics) {
		INSTANCE.drawSample(graphics, Minecraft.getInstance());
	}

	private @Nullable ItemStack @Nullable [] sampleItems;

	private void drawSample(GuiGraphics graphics, Minecraft minecraft) {
		if (this.sampleItems == null) {
			this.sampleItems = HudState.sampleHotbar();
		}

		this.now = System.nanoTime();
		this.state.fillSample();
		this.frame = this.frame(graphics, minecraft, 0.0F);
		this.effects.fillSample();
		this.equipment.fillSample();
		int outerFont = UiFont.suspend();
		this.scoreboard.fillSample(minecraft.font);
		UiFont.resume(outerFont);

		this.paint(graphics, HudPart.HOTBAR, HudPlacements.HOTBAR_WIDTH, HudPlacements.HOTBAR_HEIGHT, canvas -> {
			this.hotbar.drawSample(canvas, this.state, this.sampleItems, 0);
			this.hotbar.drawExperience(canvas, 0.62F, 27, this.now);
			this.hotbar.drawLevel(canvas, 27, this.now);
		});
		this.paint(graphics, HudPart.HEALTH, HudPlacements.VITALS_WIDTH, HudPlacements.VITALS_HEIGHT, canvas -> {
			this.vitals.drawHealth(canvas, this.state, this.now);
			this.vitals.drawArmor(canvas, this.state, this.now);
		});
		this.paint(graphics, HudPart.HUNGER, HudPlacements.VITALS_WIDTH, HudPlacements.VITALS_HEIGHT, canvas -> {
			this.vitals.drawFood(canvas, this.state, this.now);
			this.vitals.drawAir(canvas, this.state, this.now);
		});
		this.paintItemName(graphics, this.sampleItems[0], 1.0F);
		this.paintEffects(graphics);
		this.paint(graphics, HudPart.EQUIPMENT, this.equipment.width(), this.equipment.height(), this.equipment::draw);
		this.paintScoreboard(graphics);
		Bounds bossBars = HudPlacements.resolve(HudPart.BOSS_BARS, this.frame, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT);
		this.paintAt(graphics, bossBars, false, canvas -> BossBarSample.draw(canvas, minecraft.font));
	}
}
