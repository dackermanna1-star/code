package dev.ashlar.skin;

import java.util.Arrays;
import java.util.Set;
import java.util.function.IntSupplier;
import java.util.stream.Collectors;

import org.jspecify.annotations.Nullable;

import dev.ashlar.anim.Motion;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.TextTone;
import dev.ashlar.mixin.AbstractContainerScreenAccessor;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.MerchantScreen;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.Slot;

/**
 * Containers as blocks separated by a joint: the container above, the player's inventory below.
 *
 * <p>Wells are drawn from the menu's actual slots instead of being baked into a texture, so any
 * container works, and slots never move, so clicks, shift-clicks and other inventory mods behave
 * exactly as before.
 */
public final class ContainerSkin {
	/** Gap between two blocks of the same container. */
	private static final int JOINT = 2;
	private static final float TRAIL_HALF_LIFE = 55.0F;

	private static @Nullable Screen heatOwner;
	private static float[] heat = new float[0];
	private static long heatTime;
	private static @Nullable Screen skinned;

	private ContainerSkin() {
	}

	/** Whether the background of {@code screen} is ours, and its labels should follow the theme. */
	public static boolean isSkinned(Screen screen) {
		return skinned == screen;
	}

	private static void sprite(String path, SpritePainter painter) {
		Skins.sprite(path, AshlarConfig.STYLE_CONTAINERS::on, painter);
	}

	private static void container(String name, ContainerArt art, int... largeSlots) {
		Set<Integer> large = Arrays.stream(largeSlots).boxed().collect(Collectors.toUnmodifiableSet());
		Skins.texture("container/" + name, AshlarConfig.STYLE_CONTAINERS::on, (canvas, x, y, u, v, w, h) -> background(canvas, x, y, u, v, w, art, large));
	}

	static void register() {
		container("inventory", ContainerArt.inventory());
		container("crafting_table", ContainerArt.arrow(90, 38), 0);
		container("furnace", ContainerArt.furnace(), 2);
		container("blast_furnace", ContainerArt.furnace(), 2);
		container("smoker", ContainerArt.furnace(), 2);
		container("anvil", ContainerArt.anvil());
		container("smithing", ContainerArt.smithing());
		container("grindstone", ContainerArt.arrow(95, 38));
		container("cartography_table", ContainerArt.cartography(), 2);
		container("stonecutter", ContainerArt.stonecutter(), 1);
		container("loom", ContainerArt.loom(), 3);
		container("brewing_stand", ContainerArt.brewing());
		container("enchanting_table", ContainerArt.NONE);
		container("beacon", ContainerArt.beacon());
		container("villager", ContainerArt.merchant(), 2);
		container("horse", ContainerArt.mount());
		container("nautilus", ContainerArt.mount());
		container("crafter", ContainerArt.NONE, 45);
		container("generic_54", ContainerArt.NONE);
		container("shulker_box", ContainerArt.NONE);
		container("dispenser", ContainerArt.NONE);
		container("hopper", ContainerArt.NONE);
		container("creative_inventory/tab_items", ContainerArt.creativeItems());
		container("creative_inventory/tab_item_search", ContainerArt.creativeSearch());
		container("creative_inventory/tab_inventory", ContainerArt.creativeInventory());

		registerSlots();
		registerWorkstations();
		registerCreative();
		registerRecipeBook();
		registerAdvancements();
	}

	// -------------------------------------------------------------- background

	private static boolean background(Canvas canvas, int x, int y, float u, float v, int width, ContainerArt art, Set<Integer> largeSlots) {
		// Other mods sometimes borrow pieces of these textures; only whole backgrounds are ours.
		if (!(Minecraft.getInstance().screen instanceof AbstractContainerScreen<?> screen)) {
			return false;
		}

		AbstractContainerScreenAccessor access = (AbstractContainerScreenAccessor) screen;

		if (x != access.ashlar$left() || u != 0.0F || width < access.ashlar$imageWidth()) {
			return false;
		}

		if (v != 0.0F) {
			// Chests paint their lower half in a second call; the first one already covered it.
			return isSkinned(screen);
		}

		if (y != access.ashlar$top()) {
			return false;
		}

		skinned = screen;
		TextTone.use(TextTone.Mode.PANEL);
		blocks(canvas, screen, x, y, access.ashlar$imageWidth(), access.ashlar$imageHeight());
		wells(canvas, screen, x, y, access.ashlar$hoveredSlot(), largeSlots);
		art.draw(canvas, x, y);
		return true;
	}

	/** Lays out one, two or three blocks depending on what the menu contains. */
	private static void blocks(Canvas canvas, AbstractContainerScreen<?> screen, int x, int y, int width, int height) {
		if (isMerchant(screen)) {
			int split = 102;
			canvas.panel(x, y, split, height);
			stack(canvas, screen, x + split + JOINT, y, width - split - JOINT, height);
		} else {
			stack(canvas, screen, x, y, width, height);
		}
	}

	private static boolean isMerchant(AbstractContainerScreen<?> screen) {
		return screen instanceof MerchantScreen;
	}

	private static void stack(Canvas canvas, AbstractContainerScreen<?> screen, int x, int y, int width, int height) {
		int joint = AshlarConfig.INVENTORY_LABEL.on() ? -1 : jointPosition(screen);

		if (joint < 12 || joint > height - 12) {
			canvas.panel(x, y, width, height);
		} else {
			canvas.panel(x, y, width, joint);
			canvas.panel(x, y + joint + JOINT, width, height - joint - JOINT);
		}
	}

	/** Where the container ends and the player's inventory begins, or -1 if there is no such place. */
	private static int jointPosition(AbstractContainerScreen<?> screen) {
		int inventoryTop = Integer.MAX_VALUE;
		int containerBottom = 0;

		for (Slot slot : screen.getMenu().slots) {
			if (slot.x < 0 || slot.y < 0) {
				continue;
			}

			boolean storage = slot.container instanceof Inventory && slot.getContainerSlot() < Inventory.INVENTORY_SIZE;

			if (storage) {
				inventoryTop = Math.min(inventoryTop, slot.y - 1);
			} else {
				containerBottom = Math.max(containerBottom, slot.y + 17);
			}
		}

		if (inventoryTop == Integer.MAX_VALUE || inventoryTop - containerBottom < JOINT + 2) {
			return -1;
		}

		// Prefer an even margin around the lower block, but never cut into the container's slots.
		return Math.max(containerBottom + 1, inventoryTop - 5 - JOINT);
	}

	private static void wells(Canvas canvas, AbstractContainerScreen<?> screen, int x, int y, @Nullable Slot hovered, Set<Integer> largeSlots) {
		var slots = screen.getMenu().slots;
		coolDown(screen, slots.size());
		Palette palette = Palette.get();
		float inset = hairline();

		for (int i = 0; i < slots.size(); i++) {
			Slot slot = slots.get(i);

			if (!slot.isActive() || slot.x < 0 || slot.y < 0) {
				continue;
			}

			if (slot == hovered) {
				heat[i] = 1.0F;
			}

			int grow = largeSlots.contains(i) ? 5 : 1;
			float size = 16 + grow * 2 - inset * 2;
			int color = heat[i] > 0.0F ? Colors.mix(palette.sunken, palette.raisedHover, heat[i] * 0.75F) : palette.sunken;
			canvas.well(x + slot.x - grow + inset, y + slot.y - grow + inset, size, size, Radius.SMALL, color);
		}
	}

	/** Lets recently hovered slots fade out, which makes fast mouse movement easy to follow. */
	private static void coolDown(Screen screen, int slots) {
		long now = System.nanoTime();

		if (heatOwner != screen || heat.length != slots) {
			heatOwner = screen;
			heat = new float[slots];
		} else {
			float factor = Motion.reduced() ? 0.0F : (float) Math.pow(0.5, (now - heatTime) / 1_000_000.0 / Motion.scaled(TRAIL_HALF_LIFE));

			for (int i = 0; i < slots; i++) {
				heat[i] = heat[i] < 0.01F ? 0.0F : heat[i] * factor;
			}
		}

		heatTime = now;
	}

	/** Half a joint between neighbouring wells, rounded to whole physical pixels. */
	private static float hairline() {
		float pixel = Canvas.pixel();
		return pixel >= 1.0F ? 0.0F : Math.max(1, Math.round(0.5F / pixel - 0.01F)) * pixel;
	}

	// ------------------------------------------------------------------- slots

	private static void registerSlots() {
		sprite("container/slot_highlight_back", (canvas, x, y, w, h) -> {
			Screen screen = Minecraft.getInstance().screen;

			if (screen == null || !isSkinned(screen)) {
				canvas.rect(x + 4, y + 4, 16, 16, 0x50FFFFFF);
			}
		});
		sprite("container/slot_highlight_front", (canvas, x, y, w, h) -> canvas.outline(x + 3, y + 3, 18, 18, Radius.SMALL, Palette.get().accent));
		sprite("container/bundle/slot_background", (canvas, x, y, w, h) -> canvas.block(x + 1, y + 1, w - 2, h - 2, Radius.SMALL, 0x1CFFFFFF));
		sprite("container/bundle/slot_highlight_back", (canvas, x, y, w, h) -> canvas.block(x, y, w, h, Radius.SMALL, 0x30FFFFFF));
		sprite("container/bundle/slot_highlight_front", (canvas, x, y, w, h) -> canvas.outline(x, y, w, h, Radius.SMALL, Palette.get().accent));
		sprite("container/bundle/bundle_progressbar_border", (canvas, x, y, w, h) -> canvas.outline(x, y, w, h, Radius.SMALL, 0x40FFFFFF));
		sprite("container/bundle/bundle_progressbar_fill", (canvas, x, y, w, h) -> canvas.rect(x, y, w, h, Colors.shade(Palette.get().accent, -0.15F)));
		sprite("container/bundle/bundle_progressbar_full", (canvas, x, y, w, h) -> canvas.rect(x, y, w, h, 0xFFB5483B));
		sprite("container/crafter/disabled_slot", (canvas, x, y, w, h) -> {
			Palette palette = Palette.get();
			canvas.face(x, y, w, h, Radius.SMALL, palette.raised, palette.edgeLit, palette.edgeShade);
			canvas.icon(Icon.CROSS_SMALL, x + (w - 7) / 2, y + (h - 7) / 2, palette.textFaint);
		});
		sprite("container/horse/chest_slots", (canvas, x, y, w, h) -> {
		});
	}

	// ------------------------------------------------------------ workstations

	private static void registerWorkstations() {
		for (String station : new String[] {"furnace", "blast_furnace", "smoker"}) {
			sprite("container/" + station + "/burn_progress", reveal(Icon.ARROW, 1, 4, () -> Palette.get().accent));
			sprite("container/" + station + "/lit_progress", reveal(Icon.FLAME, 1, 1, () -> 0xFFF2A33C));
		}

		sprite("container/brewing_stand/brew_progress", reveal(Icon.ARROW_DOWN, 0, 1, () -> Palette.get().accent));
		sprite("container/brewing_stand/bubbles", reveal(Icon.BUBBLES, 0, 0, () -> Palette.get().text));
		sprite("container/brewing_stand/fuel_length", (canvas, x, y, w, h) -> canvas.rect(x, y, w, h, 0xFFF2A33C));

		for (String station : new String[] {"anvil", "smithing", "grindstone", "cartography_table"}) {
			sprite("container/" + station + "/error", ContainerSkin::blocked);
		}

		sprite("container/loom/error", (canvas, x, y, w, h) -> canvas.outline(x, y, w, h, Radius.SMALL, Palette.get().danger));
		sprite("container/villager/out_of_stock", ContainerSkin::blocked);

		sprite("container/anvil/text_field", (canvas, x, y, w, h) -> WidgetSkin.field(canvas, x, y, w, h, true));
		sprite("container/anvil/text_field_disabled", (canvas, x, y, w, h) -> canvas.block(x, y, w, h, Radius.CONTROL, Colors.fade(Palette.get().sunken, 0.55F)));

		registerPicker("container/stonecutter/recipe", "container/loom/pattern");

		for (String owner : new String[] {"stonecutter", "loom", "creative_inventory", "villager"}) {
			sprite("container/" + owner + "/scroller", (canvas, x, y, w, h) -> scroller(canvas, x, y, w, h, true));
			sprite("container/" + owner + "/scroller_disabled", (canvas, x, y, w, h) -> scroller(canvas, x, y, w, h, false));
		}

		sprite("container/enchanting_table/enchantment_slot", (canvas, x, y, w, h) -> enchantRow(canvas, x, y, w, h, 0.0F));
		sprite("container/enchanting_table/enchantment_slot_highlighted", (canvas, x, y, w, h) -> enchantRow(canvas, x, y, w, h, 1.0F));
		sprite("container/enchanting_table/enchantment_slot_disabled", (canvas, x, y, w, h) -> canvas.block(x, y, w, h - 1, Radius.CONTROL,
				Colors.fade(Palette.get().sunken, 0.62F)));

		Icon[] levels = {Icon.ENCHANT_1, Icon.ENCHANT_2, Icon.ENCHANT_3};

		for (int level = 0; level < 3; level++) {
			Icon icon = levels[level];
			sprite("container/enchanting_table/level_" + (level + 1), (canvas, x, y, w, h) -> canvas.icon(icon, x + 5, y + 5, Palette.get().accentText));
			sprite("container/enchanting_table/level_" + (level + 1) + "_disabled", (canvas, x, y, w, h) -> canvas.icon(icon, x + 5, y + 5, Palette.get().textFaint));
		}

		sprite("container/beacon/button", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, WidgetContext.emphasis(), false));
		sprite("container/beacon/button_highlighted", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, WidgetContext.emphasis(), false));
		sprite("container/beacon/button_selected", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 0.0F, true));
		sprite("container/beacon/button_disabled", (canvas, x, y, w, h) -> canvas.block(x, y, w, h, Radius.CONTROL, Colors.fade(Palette.get().raised, 0.3F)));
		sprite("container/beacon/confirm", (canvas, x, y, w, h) -> canvas.icon(Icon.CHECK, x + 4, y + 4, WidgetContext.active() ? Palette.get().positive : Palette.get().textFaint));
		sprite("container/beacon/cancel", (canvas, x, y, w, h) -> canvas.icon(Icon.CLOSE, x + 4, y + 4, Palette.get().danger));

		sprite("container/villager/trade_arrow", (canvas, x, y, w, h) -> canvas.icon(Icon.CHEVRON_RIGHT, x + 3, y, Palette.get().textMuted));
		sprite("container/villager/trade_arrow_out_of_stock", (canvas, x, y, w, h) -> canvas.icon(Icon.CROSS_SMALL, x + 2, y + 1, Palette.get().danger));
		sprite("container/villager/experience_bar_background", (canvas, x, y, w, h) -> canvas.rect(x, y + 1, w, 3.0F, Palette.get().sunken));
		sprite("container/villager/experience_bar_current", (canvas, x, y, w, h) -> canvas.rect(x, y + 1, w, 3.0F, Palette.get().accent));
		sprite("container/villager/experience_bar_result", (canvas, x, y, w, h) -> canvas.rect(x, y + 1, w, 3.0F, Colors.shade(Palette.get().accent, 0.45F)));
	}

	/** Uncovers an icon in step with a vanilla progress sprite whose canvas is slightly larger. */
	private static SpritePainter reveal(Icon icon, int offsetX, int offsetY, IntSupplier color) {
		return new SpritePainter() {
			@Override
			public void paint(Canvas canvas, int x, int y, int width, int height) {
				canvas.icon(icon, x + offsetX, y + offsetY, color.getAsInt());
			}

			@Override
			public void paintPart(Canvas canvas, int spriteWidth, int spriteHeight, int u, int v, int x, int y, int width, int height) {
				int left = Math.max(0, u - offsetX);
				int top = Math.max(0, v - offsetY);
				int right = Math.min(icon.width(), u + width - offsetX);
				int bottom = Math.min(icon.height(), v + height - offsetY);
				canvas.iconPart(icon, x - u + offsetX, y - v + offsetY, left, top, right - left, bottom - top, color.getAsInt());
			}
		};
	}

	private static void blocked(Canvas canvas, int x, int y, int width, int height) {
		canvas.icon(Icon.BLOCKED, x + (width - Icon.BLOCKED.width()) / 2, y + (height - Icon.BLOCKED.height()) / 2, Palette.get().danger);
	}

	private static void scroller(Canvas canvas, int x, int y, int width, int height, boolean active) {
		Palette palette = Palette.get();

		if (active) {
			canvas.face(x + 1, y, width - 2, height, Radius.SMALL, palette.raisedHover, palette.edgeLit, palette.edgeShade);
			canvas.rect(x + 3, y + height / 2.0F - 0.5F, width - 6, 1.0F, palette.accentText);
		} else {
			canvas.block(x + 1, y, width - 2, height, Radius.SMALL, Colors.fade(palette.raised, 0.5F));
		}
	}

	private static void enchantRow(Canvas canvas, int x, int y, int width, int height, float emphasis) {
		Palette palette = Palette.get();
		canvas.face(x, y, width, height - 1, Radius.CONTROL, Colors.mix(palette.raised, palette.raisedHover, emphasis), palette.edgeLit, palette.edgeShade);

		if (emphasis > 0.0F) {
			canvas.rect(x, y + 1, 2.0F, height - 3, palette.accent);
		}
	}

	private static void registerPicker(String... bases) {
		for (String base : bases) {
			sprite(base, (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 0.0F, false));
			sprite(base + "_highlighted", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 1.0F, false));
			sprite(base + "_selected", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 0.0F, true));
		}
	}

	/** One tile in a grid of choices. */
	private static void option(Canvas canvas, int x, int y, int width, int height, float emphasis, boolean selected) {
		Palette palette = Palette.get();
		float inset = hairline();
		int face = selected ? Colors.mix(palette.raised, palette.accent, 0.35F) : Colors.mix(palette.raised, palette.raisedHover, emphasis);
		canvas.face(x + inset, y + inset, width - inset * 2, height - inset * 2, Radius.SMALL, face, palette.edgeLit, palette.edgeShade);

		if (selected) {
			canvas.outline(x + inset, y + inset, width - inset * 2, height - inset * 2, Radius.SMALL, palette.accent);
		}
	}

	// ---------------------------------------------------------------- creative

	private static void registerCreative() {
		for (int column = 1; column <= 7; column++) {
			for (String state : new String[] {"selected", "unselected"}) {
				boolean selected = state.equals("selected");
				sprite("container/creative_inventory/tab_top_" + state + "_" + column, (canvas, x, y, w, h) -> tabBlock(canvas, x + 1, y + 3, w - 2, 23, selected, true));
				sprite("container/creative_inventory/tab_bottom_" + state + "_" + column, (canvas, x, y, w, h) -> tabBlock(canvas, x + 1, y + 6, w - 2, 23, selected, false));
			}
		}
	}

	/** Tabs are separate blocks above, below or beside the panel, divided from it by a joint. */
	private static void tabBlock(Canvas canvas, int x, int y, int width, int height, boolean selected, boolean markBottom) {
		Palette palette = Palette.get();
		canvas.shadow(x, y, width, height, 0.7F);
		canvas.face(x, y, width, height, Radius.CONTROL, selected ? palette.raisedHover : palette.surface, palette.edgeLit, palette.edgeShade);

		if (selected) {
			canvas.rect(x + 1, markBottom ? y + height - 2 : y, width - 2, 2.0F, palette.accent);
		}
	}

	// ------------------------------------------------------------- recipe book

	private static void registerRecipeBook() {
		Skins.texture("recipe_book", AshlarConfig.STYLE_CONTAINERS::on, TexturePainter.area((canvas, x, y, w, h) -> {
			canvas.panel(x, y, w, h);
			TextTone.use(TextTone.Mode.PANEL);
		}));
		sprite("recipe_book/button", (canvas, x, y, w, h) -> WidgetSkin.iconFace(canvas, x, y, w, h, Icon.RECIPE_BOOK, WidgetContext.emphasis(), true));
		sprite("recipe_book/button_highlighted", (canvas, x, y, w, h) -> WidgetSkin.iconFace(canvas, x, y, w, h, Icon.RECIPE_BOOK, WidgetContext.emphasis(), true));
		sprite("recipe_book/overlay_recipe", (canvas, x, y, w, h) -> canvas.panel(x, y, w, h));

		for (String prefix : new String[] {"", "furnace_"}) {
			filter("recipe_book/" + prefix + "filter_disabled", false);
			filter("recipe_book/" + prefix + "filter_enabled", true);
			overlay("recipe_book/" + (prefix.isEmpty() ? "crafting" : "furnace") + "_overlay");
		}

		for (String many : new String[] {"", "many_"}) {
			sprite("recipe_book/slot_" + many + "craftable", (canvas, x, y, w, h) -> recipeSlot(canvas, x, y, w, h, true, !many.isEmpty()));
			sprite("recipe_book/slot_" + many + "uncraftable", (canvas, x, y, w, h) -> recipeSlot(canvas, x, y, w, h, false, !many.isEmpty()));
		}

		sprite("recipe_book/tab", (canvas, x, y, w, h) -> sideTab(canvas, x, y, w, h, false));
		sprite("recipe_book/tab_selected", (canvas, x, y, w, h) -> sideTab(canvas, x, y, w, h, true));
		pageArrow("recipe_book/page_backward", Icon.CHEVRON_LEFT);
		pageArrow("recipe_book/page_forward", Icon.CHEVRON_RIGHT);
	}

	private static void filter(String path, boolean on) {
		SpritePainter painter = (canvas, x, y, w, h) -> {
			Palette palette = Palette.get();
			WidgetSkin.button(canvas, x, y, w, h, Kind.DEFAULT, WidgetContext.emphasis(), true);

			if (on) {
				canvas.block(x + 1, y + 1, w - 2, h - 2, Radius.NONE, palette.accentSoft);
			}

			canvas.icon(Icon.FILTER, x + (w - 11) / 2, y + (h - 11) / 2, on ? palette.accentText : palette.textMuted);
		};
		sprite(path, painter);
		sprite(path + "_highlighted", painter);
	}

	private static void overlay(String base) {
		sprite(base, (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 0.0F, false));
		sprite(base + "_highlighted", (canvas, x, y, w, h) -> option(canvas, x, y, w, h, 1.0F, false));
		sprite(base + "_disabled", (canvas, x, y, w, h) -> canvas.well(x, y, w, h, Radius.SMALL, Palette.get().sunken));
		sprite(base + "_disabled_highlighted", (canvas, x, y, w, h) -> canvas.well(x, y, w, h, Radius.SMALL, Palette.get().sunkenHover));
	}

	private static void recipeSlot(Canvas canvas, int x, int y, int width, int height, boolean craftable, boolean many) {
		Palette palette = Palette.get();
		float inset = hairline();
		float size = width - inset * 2;
		float emphasis = WidgetContext.emphasis();

		if (many) {
			canvas.block(x + inset + 1, y + inset + 1, size, size, Radius.SMALL, palette.edgeShade);
		}

		if (craftable) {
			canvas.face(x + inset, y + inset, size, size, Radius.SMALL, Colors.mix(palette.raised, palette.raisedHover, emphasis), palette.edgeLit, palette.edgeShade);
		} else {
			canvas.well(x + inset, y + inset, size, size, Radius.SMALL, Colors.mix(palette.sunken, palette.sunkenHover, emphasis));
			canvas.outline(x + inset, y + inset, size, size, Radius.SMALL, Colors.fade(palette.danger, 0.45F));
		}
	}

	private static void sideTab(Canvas canvas, int x, int y, int width, int height, boolean selected) {
		Palette palette = Palette.get();
		canvas.shadow(x + 3, y + 1, width - 8, height - 2, 0.7F);
		canvas.face(x + 3, y + 1, width - 8, height - 2, Radius.CONTROL, selected ? palette.raisedHover : palette.surface, palette.edgeLit, palette.edgeShade);

		if (selected) {
			canvas.rect(x + width - 7, y + 2, 2.0F, height - 4, palette.accent);
		}
	}

	private static void pageArrow(String path, Icon icon) {
		SpritePainter painter = (canvas, x, y, w, h) -> canvas.icon(icon, x + (w - icon.width()) / 2, y + (h - icon.height()) / 2,
				Colors.mix(Palette.get().textMuted, Palette.get().accentText, WidgetContext.emphasis()));
		sprite(path, painter);
		sprite(path + "_highlighted", painter);
	}

	// ------------------------------------------------------------ advancements

	private static int frameColor(boolean obtained) {
		return obtained ? Palette.get().accent : 0xFF55575E;
	}

	private static void advancementFrame(Canvas canvas, int x, int y, int size, boolean obtained, Radius radius) {
		canvas.face(x, y, size, size, radius, frameColor(obtained), 0x50FFFFFF, 0x60000000);
		canvas.block(x + 2, y + 2, size - 4, size - 4, Radius.SMALL, obtained ? Colors.shade(Palette.get().accent, -0.45F) : 0xFF26272B);
	}

	/** The title bar of a hovered advancement; an unfinished one is filled up to its progress. */
	private record AdvancementBox(boolean obtained) implements SpritePainter {
		private int color() {
			return this.obtained ? Colors.shade(Palette.get().accent, -0.5F) : 0xFF2E3036;
		}

		@Override
		public void paint(Canvas canvas, int x, int y, int width, int height) {
			TextTone.use(TextTone.Mode.DARK);
			canvas.face(x, y, width, height, Radius.PANEL, this.color(), Palette.get().hudEdge, 0x50000000);
		}

		@Override
		public void paintPart(Canvas canvas, int spriteWidth, int spriteHeight, int u, int v, int x, int y, int width, int height) {
			TextTone.use(TextTone.Mode.DARK);
			int inset = Radius.PANEL.size();
			boolean left = u == 0;
			canvas.rect(x + (left ? inset : 0), y, width - inset, height, this.color());
			canvas.rect(left ? x : x + width - inset, y + inset, inset, height - inset * 2, this.color());
		}
	}

	private static void registerAdvancements() {
		Skins.texture("advancements/window", AshlarConfig.STYLE_CONTAINERS::on, TexturePainter.area((canvas, x, y, w, h) -> {
			Palette palette = Palette.get();
			TextTone.use(TextTone.Mode.PANEL);
			int side = 9;
			int top = 18;
			int inset = Radius.PANEL.size();
			// A frame, not a panel: the scrolling tree underneath has to stay visible.
			canvas.shadow(x, y, w, h, 1.0F);
			canvas.rect(x + inset, y, w - inset * 2, 1.0F, palette.surface);
			canvas.rect(x, y + inset, w, top - inset, palette.surface);
			canvas.rect(x + 1, y + 1, w - 2, inset - 1, palette.surface);
			canvas.rect(x, y + top, side, h - top - side, palette.surface);
			canvas.rect(x + w - side, y + top, side, h - top - side, palette.surface);
			canvas.rect(x, y + h - side, w, side - inset, palette.surface);
			canvas.rect(x + 1, y + h - inset, w - 2, inset - 1, palette.surface);
			canvas.rect(x + inset, y + h - 1, w - inset * 2, 1.0F, palette.surface);
			canvas.rect(x + inset, y, w - inset * 2, 1.0F, palette.edgeLit);
			canvas.rect(x + side, y + top, w - side * 2, 1.0F, 0x60000000);
		}));

		sprite("advancements/title_box", (canvas, x, y, w, h) -> {
			TextTone.use(TextTone.Mode.DARK);
			OverlaySkin.darkSurface(canvas, x, y, w, h);
		});
		sprite("advancements/box_obtained", new AdvancementBox(true));
		sprite("advancements/box_unobtained", new AdvancementBox(false));

		for (boolean obtained : new boolean[] {true, false}) {
			String suffix = obtained ? "_frame_obtained" : "_frame_unobtained";
			sprite("advancements/task" + suffix, (canvas, x, y, w, h) -> advancementFrame(canvas, x + 2, y + 2, w - 4, obtained, Radius.CONTROL));
			sprite("advancements/goal" + suffix, (canvas, x, y, w, h) -> {
				// A second, thinner outline distinguishes goals from plain tasks.
				canvas.outline(x, y, w, h, Radius.PANEL, frameColor(obtained));
				advancementFrame(canvas, x + 2, y + 2, w - 4, obtained, Radius.PANEL);
			});
			sprite("advancements/challenge" + suffix, (canvas, x, y, w, h) -> {
				// Challenges have a stud on every side.
				canvas.rect(x + w / 2 - 4, y, 8.0F, h, frameColor(obtained));
				canvas.rect(x, y + h / 2 - 4, w, 8.0F, frameColor(obtained));
				advancementFrame(canvas, x + 2, y + 2, w - 4, obtained, Radius.CONTROL);
			});
		}

		for (String side : new String[] {"above", "below", "left", "right"}) {
			for (String position : side.equals("above") || side.equals("below") ? new String[] {"left", "middle", "right"} : new String[] {"top", "middle", "bottom"}) {
				for (boolean selected : new boolean[] {false, true}) {
					sprite("advancements/tab_" + side + "_" + position + (selected ? "_selected" : ""), (canvas, x, y, w, h) -> {
						switch (side) {
							case "above" -> tabBlock(canvas, x + 1, y + 3, w - 2, h - 9, selected, true);
							case "below" -> tabBlock(canvas, x + 1, y + 6, w - 2, h - 9, selected, false);
							case "left" -> tabBlock(canvas, x + 3, y + 1, w - 9, h - 2, selected, true);
							default -> tabBlock(canvas, x + 6, y + 1, w - 9, h - 2, selected, true);
						}
					});
				}
			}
		}
	}
}
