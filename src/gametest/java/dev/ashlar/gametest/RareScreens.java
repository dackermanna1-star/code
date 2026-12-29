package dev.ashlar.gametest;

import java.util.List;
import java.util.function.BiConsumer;

import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.ImageButton;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.ConfirmScreen;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.ShareToLanScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.BookEditScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.gui.screens.inventory.SignEditScreen;
import net.minecraft.client.gui.screens.packs.PackSelectionScreen;
import net.minecraft.client.gui.screens.social.SocialInteractionsScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.packs.repository.PackRepository;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.animal.equine.AbstractHorse;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.component.WritableBookContent;
import net.minecraft.world.level.block.entity.SignBlockEntity;
import org.lwjgl.glfw.GLFW;

/** The part of the tour that needs entities, typing or other preparation. */
final class RareScreens {
	private final ClientGameTestContext context;
	private final Stage stage;
	private final TestSingleplayerContext world;
	private final TestServerContext server;

	RareScreens(ClientGameTestContext context, Stage stage, TestSingleplayerContext world) {
		this.context = context;
		this.stage = stage;
		this.world = world;
		this.server = world.getServer();
	}

	void visit() {
		this.search();
		this.recipeBook();
		this.enchanting();
		this.merchant();
		this.horse();
		this.creativeTabs();
		this.writing();
		this.dialogs();
	}

	private void search() {
		this.stage.openBlock(this.world, "chest", "item replace block ~ ~ ~2 container.3 with golden_carrot 12", "item replace block ~ ~ ~2 container.13 with emerald 7",
				"item replace block ~ ~ ~2 container.22 with golden_axe");
		this.stage.picture("rare_search_closed");
		this.stage.pressWithControl(GLFW.GLFW_KEY_F);
		this.context.getInput().typeChars("gold");
		this.stage.picture("rare_search");
		this.stage.closeScreen();
	}

	private void recipeBook() {
		this.server.runCommand("recipe give @a *");
		this.stage.openBlock(this.world, "crafting_table");
		this.stage.clearToasts();
		this.context.runOnClient(client -> {
			for (GuiEventListener widget : List.copyOf(client.screen.children())) {
				if (widget instanceof ImageButton button) {
					button.onPress(new KeyEvent(0, 0, 0));
				}
			}
		});
		this.stage.picture("rare_recipes");
		this.stage.closeScreen();
	}

	private void enchanting() {
		this.stage.openBlock(this.world, "enchanting_table");
		this.server.runOnServer(minecraft -> {
			ServerPlayer player = minecraft.getPlayerList().getPlayers().getFirst();
			player.containerMenu.getSlot(0).set(new ItemStack(Items.IRON_SWORD));
			player.containerMenu.getSlot(1).set(new ItemStack(Items.LAPIS_LAZULI, 12));
		});
		this.context.waitTicks(5);
		this.stage.picture("rare_enchanting");
		this.stage.closeScreen();
	}

	private void merchant() {
		this.server.runCommand("execute as @p at @s run setblock ~ ~ ~2 air");
		this.server.runCommand("execute as @p at @s run summon villager ~ ~ ~2 {NoAI:1b,VillagerData:{profession:\"minecraft:librarian\",level:3,type:\"minecraft:plains\"},Xp:80,Offers:{Recipes:["
				+ "{buy:{id:\"minecraft:paper\",count:24},sell:{id:\"minecraft:emerald\",count:1},maxUses:16,uses:2},"
				+ "{buy:{id:\"minecraft:emerald\",count:9},sell:{id:\"minecraft:bookshelf\",count:1},maxUses:12,specialPrice:-3,priceMultiplier:0.05f},"
				+ "{buy:{id:\"minecraft:emerald\",count:5},buyB:{id:\"minecraft:book\",count:1},sell:{id:\"minecraft:clock\",count:1},maxUses:3,uses:3}]}}");
		this.context.waitTicks(5);
		this.withNearest(Villager.class, (villager, player) -> {
			villager.setTradingPlayer(player);
			villager.openTradingScreen(player, villager.getDisplayName(), 3);
		});
		this.context.waitFor(minecraft -> minecraft.screen instanceof AbstractContainerScreen);
		this.stage.cursorAway();
		this.context.waitTicks(3);
		this.stage.picture("rare_merchant");
		this.stage.closeScreen();
		this.server.runCommand("kill @e[type=villager]");
	}

	private void horse() {
		this.server.runCommand("execute as @p at @s run summon donkey ~ ~ ~3 {NoAI:1b,Tame:1b,ChestedHorse:1b,equipment:{saddle:{id:\"minecraft:saddle\",count:1}}}");
		this.context.waitTicks(5);
		this.withNearest(AbstractHorse.class, AbstractHorse::openCustomInventoryScreen);
		this.context.waitFor(minecraft -> minecraft.screen instanceof AbstractContainerScreen);
		this.stage.cursorAway();
		this.stage.picture("rare_horse");
		this.stage.closeScreen();
		this.server.runCommand("ride @p mount @e[type=donkey,limit=1]");
		this.context.waitTicks(10);
		this.stage.picture("rare_riding");
		this.server.runCommand("ride @p dismount");
		this.server.runCommand("kill @e[type=donkey]");
	}

	private <T extends Entity> void withNearest(Class<T> type, BiConsumer<T, ServerPlayer> action) {
		this.server.runOnServer(minecraft -> {
			ServerPlayer player = minecraft.getPlayerList().getPlayers().getFirst();
			action.accept(player.level().getEntitiesOfClass(type, player.getBoundingBox().inflate(8.0)).getFirst(), player);
		});
	}

	private void creativeTabs() {
		this.stage.gameMode(this.world, "creative");
		this.context.waitTicks(20);
		this.stage.picture("rare_hud_creative");

		for (boolean search : new boolean[] {true, false}) {
			this.context.setScreen(() -> {
				Minecraft minecraft = Minecraft.getInstance();
				return new CreativeModeInventoryScreen(minecraft.player, minecraft.player.connection.enabledFeatures(), false);
			});
			this.context.waitTicks(2);
			int[] size = this.context.computeOnClient(minecraft -> new int[] {minecraft.getWindow().getGuiScaledWidth(), minecraft.getWindow().getGuiScaledHeight()});
			int left = (size[0] - 195) / 2;
			int top = (size[1] - 136) / 2;
			this.stage.cursor(left + 195 - 14, search ? top - 14 : top + 136 + 14);
			this.context.getInput().pressMouse(0);
			this.context.waitTicks(2);
			this.stage.cursorAway();
			this.stage.picture(search ? "rare_creative_search" : "rare_creative_inventory");
			this.stage.closeScreen();
		}

		this.stage.gameMode(this.world, "survival");
	}

	private void writing() {
		this.context.setScreen(() -> new ChatScreen("/gamemode ", false));
		this.context.waitTicks(3);
		this.context.getInput().typeChars("s");
		this.stage.picture("rare_chat");
		this.context.setScreen(() -> new BookEditScreen(Minecraft.getInstance().player, new ItemStack(Items.WRITABLE_BOOK), InteractionHand.MAIN_HAND, WritableBookContent.EMPTY));
		this.context.waitTicks(2);
		this.context.getInput().typeChars("Dear diary");
		this.stage.picture("rare_book");
		this.stage.closeScreen();
		this.server.runCommand("execute as @p at @s run setblock ~ ~ ~2 oak_sign");
		this.context.waitTicks(5);
		this.context.setScreen(() -> {
			Minecraft minecraft = Minecraft.getInstance();
			return new SignEditScreen((SignBlockEntity) minecraft.level.getBlockEntity(minecraft.player.blockPosition().south(2)), true, false);
		});
		this.stage.picture("rare_sign");
		this.stage.closeScreen();
		this.server.runCommand("execute as @p at @s run setblock ~ ~ ~2 air");
	}

	private void dialogs() {
		this.context.setScreen(() -> new ConfirmScreen(yes -> {
		}, Component.literal("Delete this world?"), Component.literal("\"New World\" will be lost forever! (A long time!)"), Component.translatable("selectWorld.deleteButton"),
				Component.translatable("gui.cancel")));
		this.context.waitTicks(25);
		this.stage.picture("rare_confirm");
		this.context.setScreen(() -> new ShareToLanScreen(new PauseScreen(true)));
		this.stage.picture("rare_lan");
		this.context.setScreen(SocialInteractionsScreen::new);
		this.stage.picture("rare_social");
		this.context.setScreen(() -> {
			Minecraft minecraft = Minecraft.getInstance();
			PackRepository packs = minecraft.getResourcePackRepository();
			return new PackSelectionScreen(packs, repository -> {
			}, minecraft.getResourcePackDirectory(), Component.translatable("resourcePack.title"));
		});
		this.stage.picture("rare_packs");
		this.stage.closeScreen();
	}
}
