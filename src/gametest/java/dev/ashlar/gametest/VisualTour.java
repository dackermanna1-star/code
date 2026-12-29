package dev.ashlar.gametest;

import java.util.List;
import java.util.Locale;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices;
import dev.ashlar.screen.HudEditorScreen;
import dev.ashlar.screen.settings.SettingsScreen;
import dev.ashlar.theme.Accent;
import dev.ashlar.theme.ThemePreset;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.toasts.SystemToast;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.DeathScreen;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.achievement.StatsScreen;
import net.minecraft.client.gui.screens.advancements.AdvancementsScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.LanguageSelectScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.options.VideoSettingsScreen;
import net.minecraft.client.gui.screens.options.controls.KeyBindsScreen;
import net.minecraft.client.gui.screens.worldselection.CreateWorldScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.network.chat.Component;

/**
 * Walks through the interface in a real client and saves a picture of every stop.
 *
 * <p>Set the environment variable {@code ASHLAR_TOUR} to a comma-separated list of {@code menus},
 * {@code hud}, {@code containers}, {@code ingame}, {@code settings}, {@code rare}, {@code looks} and {@code sizes} to run only those parts.
 */
public final class VisualTour implements FabricClientGameTest {
	private static final int WIDTH = 1600;
	private static final int HEIGHT = 900;
	private static final int SCALE = 3;

	private ClientGameTestContext context;
	private Stage stage;

	static boolean includes(String part) {
		String wanted = System.getenv("ASHLAR_TOUR");
		return wanted == null || wanted.isBlank() || List.of(wanted.split(",")).contains(part);
	}

	@Override
	public void runTest(ClientGameTestContext gameTest) {
		if (List.of("menus", "hud", "containers", "ingame", "settings", "rare", "looks", "sizes").stream().noneMatch(VisualTour::includes)) {
			return;
		}

		this.context = gameTest;
		this.stage = new Stage(gameTest);
		this.stage.fastGraphics();
		this.stage.window(WIDTH, HEIGHT, SCALE);
		this.stage.cursorAway();
		this.context.waitForScreen(TitleScreen.class);
		this.context.waitTicks(20);

		if (includes("menus")) {
			this.menus();
		}

		this.context.setScreen(TitleScreen::new);
		this.stage.window(427, 240, 1);

		try (TestSingleplayerContext world = this.context.worldBuilder().create()) {
			world.getClientWorld().waitForChunksRender();
			Stage.furnish(world);
			this.stage.window(WIDTH, HEIGHT, SCALE);
			this.stage.gameMode(world, "survival");
			this.context.waitTicks(5);
			this.stage.clearToasts();

			if (includes("hud")) {
				this.hud(world);
			}

			if (includes("containers")) {
				this.containers(world);
			}

			if (includes("ingame")) {
				this.inGameMenus();
			}

			if (includes("settings")) {
				this.settings();
			}

			if (includes("looks")) {
				this.looks(world);
			}

			if (includes("sizes")) {
				this.sizes(world);
			}

			if (includes("rare")) {
				new RareScreens(this.context, this.stage, world).visit();
			}
		}

		if (includes("menus")) {
			this.context.setScreen(() -> new SelectWorldScreen(new TitleScreen()));
			this.context.waitTicks(20);
			this.stage.cursor(266, 80);
			this.context.getInput().pressMouse(0);
			this.stage.picture("menu_worlds");
			this.context.setScreen(TitleScreen::new);
		}
	}

	private void menus() {
		Minecraft minecraft = this.context.computeOnClient(client -> client);
		this.stage.picture("menu_title");
		this.stage.cursor(80, 130);
		this.stage.picture("menu_title_hover");
		this.stage.cursorAway();
		this.stage.window(960, 720, 3);
		this.stage.picture("menu_title_small");
		this.stage.window(WIDTH, HEIGHT, SCALE);
		this.context.setScreen(() -> new OptionsScreen(new TitleScreen(), minecraft.options));
		this.stage.picture("menu_options");
		this.context.setScreen(() -> new VideoSettingsScreen(new TitleScreen(), minecraft, minecraft.options));
		this.stage.picture("menu_video");

		// With these mods installed, the tour also shows how their own screens fit in.
		if (FabricLoader.getInstance().isModLoaded("sodium")) {
			this.context.setScreen(() -> new OptionsScreen(new TitleScreen(), minecraft.options));
			this.context.clickScreenButton("options.video");
			this.stage.picture("menu_sodium");
		}

		if (FabricLoader.getInstance().isModLoaded("modmenu")) {
			this.context.setScreen(TitleScreen::new);
			this.context.clickScreenButton("modmenu.title");
			this.context.waitTicks(10);
			this.stage.picture("menu_mods");
		}

		this.context.setScreen(() -> new KeyBindsScreen(new TitleScreen(), minecraft.options));
		this.stage.picture("menu_keys");
		this.context.setScreen(() -> new LanguageSelectScreen(new TitleScreen(), minecraft.options, minecraft.getLanguageManager()));
		this.stage.picture("menu_language");
		this.context.setScreen(() -> new JoinMultiplayerScreen(new TitleScreen()));
		this.stage.picture("menu_servers");
		this.context.runOnClient(client -> CreateWorldScreen.openFresh(client, () -> client.setScreen(new TitleScreen())));
		this.context.waitForScreen(CreateWorldScreen.class);
		this.stage.picture("menu_create");
	}

	private void hud(TestSingleplayerContext world) {
		TestServerContext server = world.getServer();
		this.context.waitTicks(50);
		this.stage.picture("hud_idle");
		server.runCommand("damage @p 9 minecraft:out_of_world");
		server.runCommand("effect give @a hunger 2 120 true");
		this.context.waitTicks(3);
		this.stage.pictureNow("hud_damage");
		this.context.runOnClient(minecraft -> {
			minecraft.getToastManager().addToast(new SystemToast(SystemToast.SystemToastId.PERIODIC_NOTIFICATION, Component.literal("World backup finished"), Component.literal("12 MB in 3 seconds")));
			minecraft.getToastManager().addToast(new SystemToast(SystemToast.SystemToastId.NARRATOR_TOGGLE, Component.translatable("narrator.toast.enabled"), null));
		});
		server.runCommand("advancement grant @a only minecraft:adventure/kill_a_mob");
		this.context.waitTicks(25);
		this.stage.picture("hud_toasts");
		this.stage.clearToasts();
		server.runCommand("effect give @a speed 180 1");
		server.runCommand("effect give @a absorption 180 1");
		server.runCommand("effect give @a poison 12 0");
		server.runCommand("item replace entity @a weapon.mainhand with cooked_beef 12");
		server.runCommand("bossbar add test {\"text\":\"Ender Dragon\"}");
		server.runCommand("bossbar set test players @a");
		server.runCommand("bossbar set test color purple");
		server.runCommand("bossbar set test value 64");
		server.runCommand("scoreboard objectives add kills dummy {\"text\":\"Kills\",\"color\":\"gold\"}");
		server.runCommand("scoreboard objectives setdisplay sidebar kills");
		server.runCommand("scoreboard players set Alex kills 12");
		server.runCommand("scoreboard players set Steve kills 9");
		this.context.waitTicks(50);
		this.stage.clearToasts();
		this.stage.picture("hud_busy");
		this.stage.window(854, 480, 2);
		this.stage.picture("hud_small");
		this.stage.window(WIDTH, HEIGHT, SCALE);
		server.runCommand("bossbar remove test");
		server.runCommand("scoreboard objectives remove kills");
		server.runCommand("effect clear @a");
		server.runCommand("item replace entity @a hotbar.0 with diamond_sword[enchantments={sharpness:5,looting:3},damage=420]");
	}

	private void containers(TestSingleplayerContext world) {
		TestServerContext server = world.getServer();
		this.context.setScreen(() -> new InventoryScreen(Minecraft.getInstance().player));
		this.stage.hoverSlot(36);
		this.stage.picture("box_inventory");
		this.stage.closeScreen();

		this.stage.openBlock(world, "chest", "item replace block ~ ~ ~2 container.3 with oak_log 64", "item replace block ~ ~ ~2 container.13 with emerald 7",
				"item replace block ~ ~ ~2 container.14 with enchanted_golden_apple 1");
		this.stage.hoverSlot(14);
		this.stage.picture("box_chest");
		this.stage.closeScreen();
		this.stage.openBlock(world, "furnace[lit=true]", "item replace block ~ ~ ~2 container.0 with raw_iron 12", "item replace block ~ ~ ~2 container.1 with coal 8");
		this.context.waitTicks(100);
		this.stage.cursorAway();
		this.stage.picture("box_furnace");
		this.stage.closeScreen();

		for (String block : List.of("crafting_table", "enchanting_table", "anvil", "brewing_stand", "hopper", "dispenser", "loom", "stonecutter", "smithing_table", "grindstone",
				"cartography_table", "crafter", "beacon", "shulker_box")) {
			this.stage.openBlock(world, block);
			this.stage.picture("box_" + block);
			this.stage.closeScreen();
		}

		this.stage.gameMode(world, "creative");
		this.context.setScreen(() -> {
			Minecraft minecraft = Minecraft.getInstance();
			return new CreativeModeInventoryScreen(minecraft.player, minecraft.player.connection.enabledFeatures(), false);
		});
		this.stage.picture("box_creative");
		this.stage.closeScreen();
		this.stage.gameMode(world, "survival");
		server.runCommand("execute as @p at @s run setblock ~ ~ ~2 air");
	}

	private void settings() {
		this.context.setScreen(() -> new SettingsScreen(null));

		for (AshlarConfig.Page page : AshlarConfig.PAGES) {
			this.context.runOnClient(client -> {
				for (GuiEventListener widget : List.copyOf(client.screen.children())) {
					if (widget instanceof Button button && button.getMessage().getString().equals(page.title().getString())) {
						button.onPress(new KeyEvent(0, 0, 0));
					}
				}
			});
			this.stage.picture("own_" + page.id());
		}

		this.stage.window(960, 720, 3);
		this.stage.picture("own_narrow");
		this.stage.window(WIDTH, HEIGHT, SCALE);
		this.context.setScreen(() -> new HudEditorScreen(null));
		this.stage.picture("own_editor");
		this.stage.cursor(266, 270);
		this.stage.picture("own_editor_hover");
		this.stage.closeScreen();
	}

	/** The HUD and the inventory in windows of different shapes: 16:10, ultrawide, 4:3, and small ones. */
	private void sizes(TestSingleplayerContext world) {
		int[][] windows = {{1920, 1200, 5}, {1708, 960, 4}, {1920, 600, 2}, {1920, 1080, 1}, {640, 480, 2}, {960, 1100, 3}};
		world.getServer().runCommand("effect give @a speed 180 1");
		world.getServer().runCommand("effect give @a absorption 120 1");

		for (int[] window : windows) {
			String name = window[0] + "x" + window[1] + "_scale" + window[2];
			this.stage.window(window[0], window[1], window[2]);
			this.stage.picture("size_" + name + "_hud");
			this.context.runOnClient(client -> client.setScreen(new InventoryScreen(client.player)));
			this.stage.picture("size_" + name + "_inventory");
			this.stage.closeScreen();
		}

		this.stage.window(WIDTH, HEIGHT, SCALE);
		world.getServer().runCommand("effect clear @a");
	}

	/** The settings that change how everything looks. */
	private void looks(TestSingleplayerContext world) {
		for (ThemePreset theme : ThemePreset.values()) {
			String name = theme.name().toLowerCase(Locale.ROOT);
			this.context.runOnClient(client -> AshlarConfig.THEME.set(theme));
			this.stage.openBlock(world, "chest", "item replace block ~ ~ ~2 container.13 with emerald 7");
			this.stage.hoverSlot(13);
			this.stage.picture("look_" + name + "_chest");
			this.stage.closeScreen();
			this.context.setScreen(() -> new VideoSettingsScreen(new PauseScreen(true), Minecraft.getInstance(), Minecraft.getInstance().options));
			this.stage.picture("look_" + name + "_menu");
			this.stage.closeScreen();
		}

		this.context.runOnClient(client -> {
			AshlarConfig.THEME.reset();
			AshlarConfig.HUD_LAYOUT.set(Choices.HudLayout.EXPANDED);
		});
		world.getServer().runCommand("effect give @a speed 180 1");
		world.getServer().runCommand("effect give @a poison 12 0");
		world.getServer().runCommand("damage @p 9 minecraft:out_of_world");
		this.context.waitTicks(20);
		this.stage.picture("look_expanded");
		this.context.runOnClient(client -> {
			AshlarConfig.HUD_LAYOUT.reset();
			AshlarConfig.HIGH_CONTRAST.set(true);
			AshlarConfig.CORNERS.set(Choices.Corners.SQUARE);
		});
		this.context.setScreen(() -> new SettingsScreen(null));
		this.stage.picture("look_high_contrast");
		this.stage.closeScreen();
		this.stage.picture("look_high_contrast_hud");
		this.context.runOnClient(client -> {
			AshlarConfig.HIGH_CONTRAST.reset();
			AshlarConfig.CORNERS.set(Choices.Corners.ROUNDED);
			AshlarConfig.TYPEFACE.set(Choices.Typeface.MINECRAFT);
			AshlarConfig.ACCENT.set(Accent.values()[4]);
		});
		this.context.setScreen(() -> new SettingsScreen(null));
		this.stage.picture("look_classic");
		this.stage.closeScreen();
		this.context.runOnClient(client -> AshlarConfig.TYPEFACE.set(Choices.Typeface.SMOOTH));
		this.context.setScreen(() -> new SettingsScreen(null));
		this.stage.picture("look_smooth");
		this.stage.closeScreen();
		this.context.runOnClient(client -> {
			AshlarConfig.CORNERS.reset();
			AshlarConfig.TYPEFACE.reset();
			AshlarConfig.ACCENT.reset();
		});
		world.getServer().runCommand("effect clear @a");
	}

	private void inGameMenus() {
		this.context.setScreen(() -> new PauseScreen(true));
		this.stage.picture("game_pause");
		this.context.setScreen(() -> new AdvancementsScreen(Minecraft.getInstance().player.connection.getAdvancements(), null));
		this.stage.picture("game_advancements");
		this.context.setScreen(() -> new StatsScreen(null, Minecraft.getInstance().player.getStats()));
		this.context.waitTicks(20);
		this.stage.picture("game_stats");
		this.context.setScreen(() -> new DeathScreen(Component.literal("Player0 fell from a high place"), false, Minecraft.getInstance().player));
		this.context.waitTicks(20);
		this.stage.picture("game_death");
		this.stage.closeScreen();
	}
}
