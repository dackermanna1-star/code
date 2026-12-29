package dev.ashlar.gametest;

import java.io.IOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import java.util.function.Supplier;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices;
import dev.ashlar.hud.Bounds;
import dev.ashlar.hud.HudPart;
import dev.ashlar.hud.HudPlacements;
import dev.ashlar.screen.HudEditorScreen;
import dev.ashlar.screen.settings.SettingsScreen;
import dev.ashlar.theme.ThemePreset;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.events.ContainerEventHandler;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.inventory.ContainerScreen;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Items;
import org.lwjgl.glfw.GLFW;

/**
 * Uses the interface the way a player does, with mouse and keyboard, and checks the outcome.
 *
 * <p>Skipped when {@code ASHLAR_TOUR} selects parts of the {@link VisualTour} other than {@code tests}.
 */
public final class InteractionTest implements FabricClientGameTest {
	private ClientGameTestContext context;
	private Stage stage;

	@Override
	public void runTest(ClientGameTestContext gameTest) {
		if (!VisualTour.includes("tests")) {
			return;
		}

		this.context = gameTest;
		this.stage = new Stage(gameTest);
		this.stage.fastGraphics();
		this.stage.window(1280, 720, 2);
		this.context.waitForScreen(TitleScreen.class);
		this.context.waitTicks(10);

		this.menusLeadWhereTheyShould();
		this.settingsApplyAndPersist();
		this.widgetsFitEveryWindow();
		this.stage.window(427, 240, 1);

		try (TestSingleplayerContext world = this.context.worldBuilder().create()) {
			world.getClientWorld().waitForChunksRender();
			Stage.furnish(world);
			this.stage.gameMode(world, "survival");
			this.stage.window(1280, 720, 2);
			this.chestTransfersItems(world);
			this.searchKeepsTheKeyboard(world);
			this.hotbarKeysWork();
			this.editorMovesParts();
			this.everyThemeAndLayoutDraws(world);
			this.stage.window(1280, 720, 2);
			new HudBenchmark(this.context).run();
		}
	}

	private static void check(boolean condition, String message) {
		if (!condition) {
			throw new AssertionError(message);
		}
	}

	// --------------------------------------------------------------------- menus

	private void menusLeadWhereTheyShould() {
		List<String> labels = this.context.computeOnClient(client -> widgets(client.screen).stream().map(widget -> widget.getMessage().getString()).toList());

		for (String expected : List.of("Singleplayer", "Multiplayer", "Minecraft Realms", "Options...", "Quit Game")) {
			check(labels.contains(expected), "The title screen lost its button " + expected);
		}

		this.click("Options...");
		this.context.waitForScreen(OptionsScreen.class);
		this.click("Interface…");
		this.context.waitForScreen(SettingsScreen.class);
		this.click("Arrange HUD");
		this.context.waitForScreen(HudEditorScreen.class);
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		this.context.waitForScreen(SettingsScreen.class);
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		this.context.waitForScreen(OptionsScreen.class);
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		this.context.waitForScreen(TitleScreen.class);
	}

	/** Clicks the middle of a widget with the real mouse, so layout and hit areas are covered as well. */
	private void click(String label) {
		this.clickWidget(widget -> widget.getMessage().getString().equals(label), label);
	}

	private void clickWidget(Predicate<AbstractWidget> filter, String description) {
		this.context.waitTicks(2);
		double[] middle = this.context.computeOnClient(client -> widgets(client.screen).stream().filter(widget -> widget.visible && filter.test(widget)).findFirst()
				.map(widget -> new double[] {widget.getX() + widget.getWidth() / 2.0, widget.getY() + widget.getHeight() / 2.0}).orElse(null));
		check(middle != null, "No widget: " + description);
		this.stage.cursor(middle[0], middle[1]);
		this.context.waitTick();
		this.context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		this.context.waitTicks(2);
	}

	private static List<AbstractWidget> widgets(Screen screen) {
		List<AbstractWidget> found = new ArrayList<>();
		collect(screen, found);
		return found;
	}

	private static void collect(ContainerEventHandler parent, List<AbstractWidget> found) {
		for (GuiEventListener child : parent.children()) {
			if (child instanceof AbstractWidget widget) {
				found.add(widget);
			}

			if (child instanceof ContainerEventHandler nested) {
				collect(nested, found);
			}
		}
	}

	private void settingsApplyAndPersist() {
		this.context.runOnClient(client -> AshlarConfig.PAGES.forEach(page -> page.sections().forEach(section -> section.options().forEach(option -> option.reset()))));
		this.context.setScreen(() -> new SettingsScreen(new TitleScreen()));
		this.click("Accessibility");
		this.click(this.text(() -> AshlarConfig.HIGH_CONTRAST.label().getString()));
		check(AshlarConfig.HIGH_CONTRAST.on(), "Clicking the switch did not turn on high contrast");
		this.click("HUD");
		this.click(this.text(() -> AshlarConfig.HUD_LAYOUT.label().getString()));
		check(AshlarConfig.HUD_LAYOUT.is(Choices.HudLayout.EXPANDED), "Clicking the stepper did not change the layout");
		int before = AshlarConfig.HUD_SCALE.get();
		this.click(this.text(() -> AshlarConfig.HUD_SCALE.valueText().getString()));
		this.context.getInput().pressKey(GLFW.GLFW_KEY_RIGHT);
		check(AshlarConfig.HUD_SCALE.get() != before, "The arrow keys did not move the slider");
		int scale = AshlarConfig.HUD_SCALE.get();
		this.click("Done");
		this.context.waitForScreen(TitleScreen.class);

		try {
			String saved = Files.readString(FabricLoader.getInstance().getConfigDir().resolve("ashlar.json"));
			check(saved.contains("\"high_contrast\": true"), "High contrast was not saved");
			check(saved.contains("\"" + AshlarConfig.HUD_SCALE.id() + "\": " + scale), "The HUD scale was not saved");
		} catch (IOException e) {
			throw new AssertionError("No settings file", e);
		}

		this.context.setScreen(() -> new SettingsScreen(new TitleScreen()));
		this.click("Reset this page");
		check(AshlarConfig.HUD_LAYOUT.isDefault() && AshlarConfig.HUD_SCALE.isDefault(), "Resetting the page kept old values");
		check(AshlarConfig.HIGH_CONTRAST.on(), "Resetting a page changed another page");
		this.context.runOnClient(client -> AshlarConfig.HIGH_CONTRAST.reset());
		this.context.setScreen(TitleScreen::new);
	}

	private String text(Supplier<String> supplier) {
		return this.context.computeOnClient(client -> supplier.get());
	}

	/** Resizes the open screen instead of reopening it, because that is what players do. */
	private void widgetsFitEveryWindow() {
		List<Supplier<Screen>> screens = List.of(TitleScreen::new, () -> new OptionsScreen(new TitleScreen(), Minecraft.getInstance().options),
				() -> new SettingsScreen(new TitleScreen()), () -> new HudEditorScreen(new TitleScreen()));

		List<String> problems = new ArrayList<>();

		for (Supplier<Screen> screen : screens) {
			this.context.setScreen(screen);

			for (int[] window : new int[][] {{640, 480, 2}, {854, 480, 1}, {1280, 800, 3}, {1440, 900, 3}, {2560, 1080, 4}, {1920, 1080, 4}, {2560, 1600, 6}}) {
				this.stage.window(window[0], window[1], window[2]);
				String place = " at " + window[0] + "×" + window[1] + ", GUI scale " + window[2];
				this.context.runOnClient(client -> collectLayoutProblems(client.screen, place, problems));
			}
		}

		check(problems.isEmpty(), String.join("\n", problems));
		this.context.setScreen(TitleScreen::new);
		this.stage.window(1280, 720, 2);
	}

	private static void collectLayoutProblems(Screen screen, String place, List<String> problems) {
		List<AbstractWidget> widgets = screen.children().stream().filter(AbstractWidget.class::isInstance).map(AbstractWidget.class::cast).filter(widget -> widget.visible).toList();

		for (AbstractWidget widget : widgets) {
			String name = screen.getClass().getSimpleName() + ": \"" + widget.getMessage().getString() + "\"";

			if (widget.getX() < 0 || widget.getY() < 0 || widget.getRight() > screen.width || widget.getBottom() > screen.height) {
				problems.add(name + " is outside the screen" + place);
			}

			for (AbstractWidget other : widgets) {
				if (other != widget && widget.getX() < other.getRight() && other.getX() < widget.getRight() && widget.getY() < other.getBottom() && other.getY() < widget.getBottom()) {
					problems.add(name + " overlaps \"" + other.getMessage().getString() + "\"" + place);
				}
			}
		}
	}

	// ---------------------------------------------------------------- containers

	private int serverCount(TestSingleplayerContext world, Item item) {
		return world.getServer().computeOnServer(server -> server.getPlayerList().getPlayers().getFirst().containerMenu.slots.stream().limit(27)
				.filter(slot -> slot.getItem().is(item)).mapToInt(slot -> slot.getItem().getCount()).sum());
	}

	private void chestTransfersItems(TestSingleplayerContext world) {
		this.stage.openBlock(world, "chest", "item replace block ~ ~ ~2 container.0 with emerald 5");
		// The first inventory slot below the chest holds 64 cobblestone.
		this.stage.hoverSlot(27);
		this.context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		this.stage.hoverSlot(10);
		this.context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_RIGHT);
		this.context.waitTicks(3);
		check(this.serverCount(world, Items.COBBLESTONE) == 1, "A right-click should place exactly one item");
		this.stage.hoverSlot(27);
		this.context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		this.context.waitTicks(3);
		int held = world.getServer().computeOnServer(server -> server.getPlayerList().getPlayers().getFirst().getInventory().getItem(9).getCount());
		check(held == 63, "The remaining stack was not put back, found " + held);
		// Number keys swap with the hotbar while a slot is hovered.
		this.stage.hoverSlot(0);
		this.context.getInput().pressKey(GLFW.GLFW_KEY_8);
		this.context.waitTicks(3);
		check(this.serverCount(world, Items.EMERALD) == 0, "The number key did not take the emeralds");
		this.context.getInput().pressKey(options -> options.keyInventory);
		this.context.waitFor(Stage::noScreen);
	}

	private void searchKeepsTheKeyboard(TestSingleplayerContext world) {
		this.stage.openBlock(world, "chest", "item replace block ~ ~ ~2 container.0 with emerald 5");
		this.stage.pressWithControl(GLFW.GLFW_KEY_F);
		this.context.getInput().pressKey(options -> options.keyInventory);
		this.context.getInput().typeChars("e");
		this.context.waitTicks(2);
		check(this.context.computeOnClient(client -> client.screen instanceof ContainerScreen), "Typing \"e\" in the search closed the chest");
		check("e".equals(this.context.computeOnClient(client -> searchText(client.screen))), "The search did not receive the typed letter");
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		check(this.context.computeOnClient(client -> client.screen instanceof ContainerScreen && searchText(client.screen).isEmpty()), "Escape should only close the search first");
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		this.context.waitFor(Stage::noScreen);
		// The same through the magnifier.
		this.stage.openBlock(world, "chest");
		this.clickWidget(widget -> !(widget instanceof EditBox), "search button");
		check(this.context.computeOnClient(client -> client.screen.getFocused() instanceof EditBox field && field.isVisible()), "The magnifier did not open the search");
		this.stage.closeScreen();
	}

	private static String searchText(Screen screen) {
		return screen.children().stream().filter(EditBox.class::isInstance).map(child -> ((EditBox) child).getValue()).findFirst().orElse("missing");
	}

	private void hotbarKeysWork() {
		this.context.getInput().pressKey(GLFW.GLFW_KEY_5);
		this.context.waitTicks(2);
		check(this.context.computeOnClient(client -> client.player.getInventory().getSelectedSlot()) == 4, "Pressing 5 did not select the fifth slot");
		this.context.getInput().scroll(-1.0);
		this.context.waitTicks(2);
		check(this.context.computeOnClient(client -> client.player.getInventory().getSelectedSlot()) == 5, "Scrolling did not select the next slot");
		this.context.getInput().pressKey(GLFW.GLFW_KEY_1);
		this.context.getInput().pressKey(options -> options.keyInventory);
		this.context.waitForScreen(InventoryScreen.class);
		this.stage.closeScreen();
		this.context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		this.context.waitForScreen(PauseScreen.class);
		this.click("Back to Game");
		this.context.waitFor(Stage::noScreen);
	}

	// ---------------------------------------------------------------- HUD editor

	private void editorMovesParts() {
		this.context.setScreen(() -> new HudEditorScreen(null));
		this.context.waitTicks(3);
		double[] effects = this.middleOf(HudPart.EFFECTS);
		this.stage.cursor(effects[0], effects[1]);
		this.context.getInput().holdMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		this.context.waitTick();
		this.stage.cursor(60, 80);
		this.context.waitTick();
		this.context.getInput().releaseMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		this.context.waitTicks(2);
		double[] moved = this.middleOf(HudPart.EFFECTS);
		check(Math.abs(moved[0] - 60) < 8 && Math.abs(moved[1] - 80) < 8, "Dragging moved the effects to " + moved[0] + ", " + moved[1]);
		this.stage.cursor(moved[0], moved[1]);
		this.context.getInput().scroll(1.0);
		this.context.waitTicks(2);
		check(HudPlacements.get(HudPart.EFFECTS).scale() > 1.0F, "Scrolling did not enlarge the effects");
		this.context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_RIGHT);
		check(!HudPlacements.get(HudPart.EFFECTS).visible(), "A right-click did not hide the effects");
		this.click("Reset part");
		check(HudPlacements.get(HudPart.EFFECTS).isDefault(), "The part was not reset");
		this.stage.closeScreen();
	}

	private double[] middleOf(HudPart part) {
		return this.context.computeOnClient(client -> {
			Bounds bounds = HudPlacements.bounds(part);
			return new double[] {bounds.x + bounds.width * bounds.scale / 2.0, bounds.y + bounds.height * bounds.scale / 2.0};
		});
	}

	// ------------------------------------------------------------- appearance

	/** Draws every combination that takes a different path; a mistake shows up as a crash or GL error. */
	private void everyThemeAndLayoutDraws(TestSingleplayerContext world) {
		world.getServer().runCommand("effect give @a speed 60 1");
		world.getServer().runCommand("effect give @a poison 5 0");

		for (ThemePreset theme : ThemePreset.values()) {
			for (Choices.HudLayout layout : Choices.HudLayout.values()) {
				this.context.runOnClient(client -> {
					AshlarConfig.THEME.set(theme);
					AshlarConfig.HUD_LAYOUT.set(layout);
					AshlarConfig.CORNERS.cycle(1);
					AshlarConfig.CROSSHAIR.cycle(1);
					AshlarConfig.CROSSHAIR_COLOR.cycle(1);
				});
				this.context.waitTicks(3);
				this.context.setScreen(() -> new InventoryScreen(Minecraft.getInstance().player));
				this.context.waitTicks(2);
				this.stage.closeScreen();
			}
		}

		for (int scale = 1; scale <= 6; scale++) {
			this.stage.window(2560, 1600, scale);
			this.context.waitTicks(2);
		}

		// Everything off has to look and work like the original game.
		this.context.runOnClient(client -> {
			AshlarConfig.PAGES.forEach(page -> page.sections().forEach(section -> section.options().forEach(option -> option.reset())));
			AshlarConfig.HUD.set(false);
			AshlarConfig.STYLE_WIDGETS.set(false);
			AshlarConfig.STYLE_CONTAINERS.set(false);
		});
		this.stage.window(1280, 720, 2);
		this.context.setScreen(() -> new InventoryScreen(Minecraft.getInstance().player));
		this.context.waitTicks(2);
		this.stage.picture("tests_everything_off");
		this.context.setScreen(() -> new PauseScreen(true));
		this.context.waitTicks(2);
		this.stage.closeScreen();
		this.context.runOnClient(client -> {
			AshlarConfig.HUD.reset();
			AshlarConfig.STYLE_WIDGETS.reset();
			AshlarConfig.STYLE_CONTAINERS.reset();
		});
		ServerPlayer player = world.getServer().computeOnServer(server -> server.getPlayerList().getPlayers().getFirst());
		check(player != null, "The player left the game");
	}
}
