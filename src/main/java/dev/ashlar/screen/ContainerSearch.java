package dev.ashlar.screen;

import java.util.Locale;

import org.jspecify.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.mixin.AbstractContainerScreenAccessor;
import dev.ashlar.skin.ContainerSkin;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.ScreenKeyboardEvents;
import net.fabricmc.fabric.api.client.screen.v1.ScreenMouseEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.AnvilScreen;
import net.minecraft.client.gui.screens.inventory.ContainerScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.gui.screens.inventory.ShulkerBoxScreen;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.core.Holder;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.ItemEnchantments;

/**
 * Finds items in an open container by dimming everything else. Purely visual: no slot is moved,
 * blocked or clicked, so it is safe on every server.
 */
public final class ContainerSearch {
	private static final int FIELD_HEIGHT = 12;
	private static final int BUTTON_SIZE = 11;

	/** The search of the open container; there is never more than one. */
	private static @Nullable ContainerSearch current;

	private final AbstractContainerScreen<?> screen;
	private EditBox field;
	private @Nullable SearchButton button;
	private String query = "";

	private ContainerSearch(AbstractContainerScreen<?> screen) {
		this.screen = screen;
		this.field = this.createField();
	}

	static void attach(AbstractContainerScreen<?> screen) {
		// The creative inventory has its own search, and the anvil's name field needs the keyboard.
		if (!AshlarConfig.CONTAINER_SEARCH.on() || screen instanceof CreativeModeInventoryScreen || screen instanceof AnvilScreen) {
			current = null;
			return;
		}

		ContainerSearch previous = current;
		ContainerSearch search = new ContainerSearch(screen);
		current = search;

		if (previous != null && previous.screen == screen && previous.field.visible) {
			search.open();
			search.field.setValue(previous.query);
		}

		Screens.getButtons(screen).add(search.field);

		if (screen instanceof ContainerScreen || screen instanceof ShulkerBoxScreen) {
			search.button = new SearchButton(search);
			Screens.getButtons(screen).add(search.button);
		}

		ScreenKeyboardEvents.allowKeyPress(screen).register((opened, event) -> !search.handleKey(event));
		ScreenMouseEvents.allowMouseClick(screen).register((opened, event) -> {
			if (search.field.isFocused() && !search.field.isMouseOver(event.x(), event.y())) {
				screen.setFocused(null);
			}

			return true;
		});
		ScreenEvents.remove(screen).register(closed -> {
			if (current == search) {
				current = null;
			}
		});
	}

	private EditBox createField() {
		AbstractContainerScreenAccessor place = (AbstractContainerScreenAccessor) this.screen;
		boolean inTitleRow = this.screen instanceof ContainerScreen || this.screen instanceof ShulkerBoxScreen || place.ashlar$top() < FIELD_HEIGHT + 4;
		int width = Math.min(96, place.ashlar$imageWidth() - 14);
		int x = place.ashlar$left() + place.ashlar$imageWidth() - width - (inTitleRow ? 6 : 0);
		int y = inTitleRow ? place.ashlar$top() + 3 : place.ashlar$top() - FIELD_HEIGHT - 3;
		EditBox box = new EditBox(Minecraft.getInstance().font, x, y, width, FIELD_HEIGHT, Component.translatable("ashlar.search.button"));
		box.setHint(Component.translatable("ashlar.search.hint"));
		box.setMaxLength(64);
		box.setResponder(text -> this.query = text.strip().toLowerCase(Locale.ROOT));
		box.visible = false;
		return box;
	}

	private void open() {
		this.field.visible = true;
		this.screen.setFocused(this.field);
	}

	private void close() {
		this.field.setValue("");
		this.field.visible = false;
		this.screen.setFocused(null);
	}

	/** @return whether the key was used and must not reach the container */
	private boolean handleKey(KeyEvent event) {
		if (event.key() == GLFW.GLFW_KEY_F && event.hasControlDownWithQuirk() && !event.hasShiftDown() && !event.hasAltDown()) {
			this.open();
			this.field.moveCursorToEnd(false);
			this.field.setHighlightPos(0);
			return true;
		}

		if (!this.field.visible) {
			return false;
		}

		if (event.isEscape()) {
			this.close();
			return true;
		}

		if (!this.field.isFocused()) {
			return false;
		}

		// Letters must not trigger "close inventory", "drop" or a hotbar swap while typing.
		if (event.isConfirmation()) {
			this.screen.setFocused(null);
		} else {
			this.field.keyPressed(event);
		}

		return true;
	}

	/** Called after a slot was drawn; covers it when its item does not match. */
	public static void shade(AbstractContainerScreen<?> screen, GuiGraphics graphics, Slot slot) {
		ContainerSearch search = current;

		if (search == null || search.screen != screen || search.query.isEmpty() || matches(slot.getItem(), search.query)) {
			return;
		}

		graphics.fill(slot.x, slot.y, slot.x + 16, slot.y + 16, Colors.withAlpha(ContainerSkin.isSkinned(screen) ? Palette.get().sunken : 0xFF8B8B8B, 0.82F));
	}

	/** Compares with the item's shown name, its type, its id and its enchantments. */
	static boolean matches(ItemStack stack, String query) {
		if (stack.isEmpty()) {
			return false;
		}

		return contains(stack.getHoverName(), query) || contains(stack.getItemName(), query)
				|| BuiltInRegistries.ITEM.getKey(stack.getItem()).toString().contains(query)
				|| enchanted(stack.get(DataComponents.ENCHANTMENTS), query) || enchanted(stack.get(DataComponents.STORED_ENCHANTMENTS), query);
	}

	private static boolean enchanted(@Nullable ItemEnchantments enchantments, String query) {
		if (enchantments == null || enchantments.isEmpty()) {
			return false;
		}

		for (Holder<Enchantment> enchantment : enchantments.keySet()) {
			if (contains(enchantment.value().description(), query)) {
				return true;
			}
		}

		return false;
	}

	private static boolean contains(Component text, String query) {
		return text.getString().toLowerCase(Locale.ROOT).contains(query);
	}

	/** The magnifier in the title row of storage containers. */
	private static final class SearchButton extends AbstractButton {
		private final ContainerSearch search;

		private SearchButton(ContainerSearch search) {
			super(search.field.getRight() - BUTTON_SIZE, search.field.getY(), BUTTON_SIZE, BUTTON_SIZE, Component.translatable("ashlar.search.button"));
			this.search = search;
			this.setTooltip(Tooltip.create(this.getMessage()));
		}

		@Override
		public void onPress(InputWithModifiers input) {
			this.search.open();
		}

		/** The field it opens gets the focus instead. */
		@Override
		public boolean shouldTakeFocusAfterInteraction() {
			return false;
		}

		@Override
		public boolean isActive() {
			return super.isActive() && !this.search.field.visible;
		}

		@Override
		public boolean isMouseOver(double mouseX, double mouseY) {
			return !this.search.field.visible && super.isMouseOver(mouseX, mouseY);
		}

		@Override
		protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
			if (this.search.field.visible) {
				return;
			}

			Palette palette = Palette.get();

			try (Canvas canvas = Canvas.on(graphics)) {
				// A container drawn by a resource pack is most likely as light as the original.
				boolean skinned = ContainerSkin.isSkinned(this.search.screen);
				canvas.icon(Icon.SEARCH, this.getX(), this.getY(), Colors.mix(skinned ? palette.textMuted : 0xFF5A5A5A, skinned ? palette.accentText : Colors.BLACK, WidgetContext.emphasis()));
			}
		}

		@Override
		protected void updateWidgetNarration(NarrationElementOutput output) {
			this.defaultButtonNarrationText(output);
		}
	}
}
