package dev.ashlar.gametest;

import java.util.List;

import dev.ashlar.mixin.AbstractContainerScreenAccessor;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.fabricmc.fabric.mixin.client.gametest.input.KeyboardHandlerAccessor;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ParticleStatus;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.Slot;
import org.lwjgl.glfw.GLFW;

/** Shared set-up steps for the tests that run in a real client. */
final class Stage {
	private final ClientGameTestContext context;

	Stage(ClientGameTestContext context) {
		this.context = context;
	}

	/** Cheap graphics settings: these tests usually run on a software renderer. */
	void fastGraphics() {
		this.context.runOnClient(minecraft -> {
			minecraft.options.renderDistance().set(3);
			minecraft.options.simulationDistance().set(5);
			minecraft.options.cloudStatus().set(CloudStatus.OFF);
			minecraft.options.particles().set(ParticleStatus.MINIMAL);
			minecraft.options.entityShadows().set(false);
			minecraft.options.enableVsync().set(false);
			minecraft.options.framerateLimit().set(260);
		});
	}

	void window(int width, int height, int guiScale) {
		this.context.getInput().resizeWindow(width, height);
		this.context.runOnClient(minecraft -> {
			minecraft.options.guiScale().set(guiScale);
			minecraft.resizeDisplay();
		});
		this.context.waitTicks(2);
	}

	/** Waits long enough for every animation to settle, then saves a picture. */
	void picture(String name) {
		this.context.waitTicks(6);
		this.pictureNow(name);
	}

	void pictureNow(String name) {
		this.context.takeScreenshot(TestScreenshotOptions.of(name).disableCounterPrefix());
	}

	/** Pop-ups caused by the set-up commands would cover the corner of every picture. */
	void clearToasts() {
		this.context.runOnClient(minecraft -> {
			minecraft.getToastManager().clear();
			minecraft.gui.getChat().clearMessages(false);
		});
	}

	/**
	 * Closes the screen as the player would. A container has to be closed on the server too, or the
	 * server closes it later, and with it whatever screen is open by then.
	 */
	void closeScreen() {
		this.context.runOnClient(minecraft -> {
			if (minecraft.screen instanceof AbstractContainerScreen && minecraft.player != null) {
				minecraft.player.closeContainer();
			} else {
				minecraft.setScreen(null);
			}
		});
		this.context.waitTicks(2);
	}

	void cursorAway() {
		this.context.getInput().setCursorPos(1, 1);
	}

	/** Moves the cursor to a position in GUI coordinates. */
	void cursor(double guiX, double guiY) {
		int scale = this.context.computeOnClient(minecraft -> minecraft.getWindow().getGuiScale());
		this.context.getInput().setCursorPos(guiX * scale, guiY * scale);
	}

	/** A daylight scene with a stocked player: gear, stacks, enchanted and worn items. */
	static void furnish(TestSingleplayerContext world) {
		TestServerContext server = world.getServer();

		for (String command : List.of(
				"gamerule show_advancement_messages false", "gamerule send_command_feedback false", "time set 2000", "weather clear", "gamerule advance_time false", "gamerule advance_weather false", "gamerule spawn_mobs false",
				"item replace entity @a hotbar.0 with diamond_sword[enchantments={sharpness:5,looting:3},damage=420]",
				"item replace entity @a hotbar.1 with diamond_pickaxe[damage=1100]",
				"item replace entity @a hotbar.2 with iron_axe[damage=230]",
				"item replace entity @a hotbar.3 with bow",
				"item replace entity @a hotbar.4 with oak_planks 64",
				"item replace entity @a hotbar.5 with torch 32",
				"item replace entity @a hotbar.6 with cooked_beef 12",
				"item replace entity @a hotbar.8 with water_bucket",
				"item replace entity @a weapon.offhand with shield",
				"item replace entity @a armor.head with diamond_helmet[damage=350]",
				"item replace entity @a armor.chest with diamond_chestplate[damage=60]",
				"item replace entity @a armor.legs with iron_leggings[damage=100]",
				"item replace entity @a armor.feet with iron_boots[damage=170]",
				"item replace entity @a inventory.0 with cobblestone 64",
				"item replace entity @a inventory.1 with cobblestone 41",
				"item replace entity @a inventory.2 with dirt 64",
				"item replace entity @a inventory.4 with iron_ingot 23",
				"item replace entity @a inventory.5 with gold_ingot 9",
				"item replace entity @a inventory.6 with diamond 5",
				"item replace entity @a inventory.9 with netherite_ingot 1",
				"item replace entity @a inventory.11 with redstone 47",
				"item replace entity @a inventory.12 with ender_pearl 8",
				"item replace entity @a inventory.15 with golden_apple 3",
				"item replace entity @a inventory.18 with enchanted_book[stored_enchantments={mending:1}]",
				"item replace entity @a inventory.20 with elytra[damage=200]",
				"item replace entity @a inventory.26 with map 1",
				"xp set @a 27 levels", "xp set @a 60 points")) {
			server.runCommand(command);
		}

		world.getClientWorld().waitForChunksRender();
	}

	void gameMode(TestSingleplayerContext world, String mode) {
		world.getServer().runCommand("gamemode " + mode + " @a");
		this.context.waitTicks(2);
	}

	void look(TestSingleplayerContext world, float yaw, float pitch) {
		world.getServer().runCommand("execute as @a at @s run tp @s ~ ~ ~ " + yaw + " " + pitch);
		this.context.waitTicks(3);
	}

	/** Places a block next to the player and opens its menu the way a right-click would. */
	void openBlock(TestSingleplayerContext world, String block, String... setup) {
		TestServerContext server = world.getServer();
		server.runCommand("execute as @p at @s run setblock ~ ~ ~2 air");
		server.runCommand("execute as @p at @s run setblock ~ ~ ~2 " + block);

		for (String command : setup) {
			server.runCommand("execute as @p at @s run " + command);
		}

		this.context.waitTicks(3);
		server.runOnServer(minecraft -> {
			ServerPlayer player = minecraft.getPlayerList().getPlayers().getFirst();
			BlockPos pos = player.blockPosition().south(2);
			player.openMenu(player.level().getBlockState(pos).getMenuProvider(player.level(), pos));
		});
		this.context.waitFor(minecraft -> minecraft.screen instanceof AbstractContainerScreen);
		this.cursorAway();
		this.context.waitTicks(4);
	}

	/** Presses Control and a key. The test framework itself never reports modifiers with a key. */
	void pressWithControl(int key) {
		this.context.runOnClient(minecraft -> ((KeyboardHandlerAccessor) minecraft.keyboardHandler).invokeOnKey(minecraft.getWindow().handle(), GLFW.GLFW_PRESS,
				new KeyEvent(key, 0, GLFW.GLFW_MOD_CONTROL)));
		this.context.waitTick();
	}

	/** Hovers a slot of the open container by its index. */
	void hoverSlot(int index) {
		double[] position = this.context.computeOnClient(minecraft -> {
			AbstractContainerScreen<?> screen = (AbstractContainerScreen<?>) minecraft.screen;
			AbstractContainerScreenAccessor accessor = (AbstractContainerScreenAccessor) screen;
			Slot slot = screen.getMenu().getSlot(index);
			return new double[] {accessor.ashlar$left() + slot.x + 8, accessor.ashlar$top() + slot.y + 8};
		});
		this.cursor(position[0], position[1]);
		this.context.waitTicks(2);
	}

	static boolean noScreen(Minecraft minecraft) {
		return minecraft.screen == null;
	}
}
