package dev.ashlar.skin;

import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/**
 * The fixed drawings between the slots of each workstation: arrows, wells, pipes.
 *
 * <p>Coordinates are relative to the container's top-left corner and match vanilla's layout,
 * because slots, widgets and progress sprites stay where the game puts them.
 */
@FunctionalInterface
interface ContainerArt {
	ContainerArt NONE = (canvas, x, y) -> {
	};

	void draw(Canvas canvas, int x, int y);

	private static int ink() {
		return Palette.get().textFaint;
	}

	static ContainerArt inventory() {
		return (canvas, x, y) -> {
			canvas.well(x + 26, y + 8, 49, 70, Radius.SMALL, Palette.get().sunken);
			canvas.icon(Icon.ARROW_SMALL, x + 136, y + 33, ink());
		};
	}

	static ContainerArt arrow(int arrowX, int arrowY) {
		return (canvas, x, y) -> canvas.icon(Icon.ARROW, x + arrowX, y + arrowY, ink());
	}

	/** The flame and arrow themselves are sprites; this is their unlit state. */
	static ContainerArt furnace() {
		return (canvas, x, y) -> {
			canvas.icon(Icon.FLAME, x + 57, y + 37, Colors.fade(ink(), 0.55F));
			canvas.icon(Icon.ARROW, x + 80, y + 38, ink());
		};
	}

	static ContainerArt anvil() {
		return (canvas, x, y) -> {
			largeItem(canvas, new ItemStack(Items.ANVIL), x + 17, y + 7);
			canvas.icon(Icon.PLUS, x + 54, y + 50, ink());
			canvas.icon(Icon.ARROW, x + 102, y + 51, ink());
		};
	}

	static ContainerArt smithing() {
		return (canvas, x, y) -> {
			largeItem(canvas, new ItemStack(Items.SMITHING_TABLE), x + 7, y + 7);
			canvas.icon(Icon.ARROW, x + 68, y + 52, ink());
		};
	}

	static ContainerArt cartography() {
		return (canvas, x, y) -> {
			canvas.icon(Icon.PLUS, x + 17, y + 36, ink());
			canvas.icon(Icon.ARROW, x + 37, y + 38, ink());
		};
	}

	static ContainerArt brewing() {
		return (canvas, x, y) -> {
			int pipe = Colors.fade(ink(), 0.7F);
			// Fuel line from the blaze powder slot to the burner below the ingredient.
			canvas.rect(x + 34, y + 24, 12.0F, 1.0F, pipe);
			canvas.rect(x + 45, y + 25, 1.0F, 21.0F, pipe);
			canvas.rect(x + 45, y + 46, 15.0F, 1.0F, pipe);
			canvas.well(x + 59, y + 43, 20, 6, Radius.NONE, Palette.get().sunken);
			// Pipes from the ingredient to the three bottles.
			canvas.rect(x + 87, y + 34, 1.0F, 23.0F, pipe);
			canvas.rect(x + 83, y + 34, 1.0F, 25.0F, pipe);
			canvas.rect(x + 74, y + 58, 10.0F, 1.0F, pipe);
			canvas.rect(x + 91, y + 34, 1.0F, 25.0F, pipe);
			canvas.rect(x + 91, y + 58, 10.0F, 1.0F, pipe);
			canvas.icon(Icon.BUBBLES, x + 63, y + 14, Colors.fade(ink(), 0.45F));
			canvas.icon(Icon.ARROW_DOWN, x + 97, y + 17, Colors.fade(ink(), 0.7F));
		};
	}

	static ContainerArt picker(int left, int top, int width, int height) {
		return (canvas, x, y) -> {
			canvas.well(x + left, y + top, width, height, Radius.SMALL, Palette.get().sunken);
			canvas.block(x + 119, y + top, 12, height, Radius.SMALL, Colors.fade(Palette.get().sunken, 0.6F));
		};
	}

	static ContainerArt loom() {
		ContainerArt picker = picker(59, 12, 58, 58);
		return (canvas, x, y) -> {
			picker.draw(canvas, x, y);
			canvas.well(x + 140, y + 7, 22, 42, Radius.SMALL, Palette.get().sunken);
		};
	}

	static ContainerArt stonecutter() {
		return picker(51, 13, 66, 57);
	}

	static ContainerArt beacon() {
		return (canvas, x, y) -> {
			Palette palette = Palette.get();
			canvas.well(x + 7, y + 6, 106, 94, Radius.CONTROL, palette.sunken);
			canvas.well(x + 116, y + 6, 107, 94, Radius.CONTROL, palette.sunken);

			for (int tier = 1; tier <= 3; tier++) {
				pyramid(canvas, x + 25, y + 27 + (tier - 1) * 25, tier);
			}

			pyramid(canvas, x + 167, y + 26, 4);
		};
	}

	/** A pyramid with {@code tiers} of its four layers lit. */
	private static void pyramid(Canvas canvas, int centreX, int y, int tiers) {
		Palette palette = Palette.get();

		for (int layer = 0; layer < 4; layer++) {
			int half = 2 + layer * 2;
			boolean lit = layer < tiers;
			canvas.rect(centreX - half, y + layer * 4, half * 2, 3.0F, lit ? palette.accent : palette.joint);
			canvas.rect(centreX - half, y + layer * 4, half * 2, 1.0F, lit ? 0x40FFFFFF : 0);
		}
	}

	static ContainerArt mount() {
		return (canvas, x, y) -> canvas.well(x + 26, y + 18, 52, 52, Radius.SMALL, Palette.get().sunken);
	}

	static ContainerArt merchant() {
		return (canvas, x, y) -> {
			canvas.rect(x + 94, y + 18, 6.0F, 140.0F, Colors.fade(Palette.get().sunken, 0.6F));
			canvas.icon(Icon.ARROW, x + 187, y + 41, ink());
		};
	}

	static ContainerArt creativeItems() {
		return (canvas, x, y) -> canvas.block(x + 174, y + 17, 14, 114, Radius.SMALL, Colors.fade(Palette.get().sunken, 0.6F));
	}

	static ContainerArt creativeSearch() {
		ContainerArt items = creativeItems();
		return (canvas, x, y) -> {
			items.draw(canvas, x, y);
			WidgetSkin.field(canvas, x + 79, y + 3, 92, 13, false);
		};
	}

	static ContainerArt creativeInventory() {
		return (canvas, x, y) -> canvas.well(x + 73, y + 6, 32, 43, Radius.SMALL, Palette.get().sunken);
	}

	/** The station's own block as a double-size pixel icon. */
	private static void largeItem(Canvas canvas, ItemStack stack, int x, int y) {
		canvas.flush();
		var pose = canvas.graphics().pose();
		pose.pushMatrix();
		pose.translate(x, y);
		pose.scale(2.0F, 2.0F);
		canvas.graphics().renderFakeItem(stack, 0, 0);
		pose.popMatrix();
	}
}
