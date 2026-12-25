package net.alicemod.world;

import java.util.Map;
import java.util.UUID;
import net.alicemod.AliceConfig;
import net.alicemod.brain.AliceBrain;
import net.alicemod.brain.PlayerActivity;
import net.alicemod.entity.AliceEntity;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.fabricmc.fabric.api.entity.event.v1.EntitySleepEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerEntityCombatEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerEntityWorldChangeEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerLivingEntityEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerPlayerEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerEntityEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.message.v1.ServerMessageEvents;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.stats.Stat;
import net.minecraft.stats.Stats;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import org.jspecify.annotations.Nullable;

/** Connects the game's events to Alice. Nothing in here decides anything. */
public final class AliceEvents {
	private AliceEvents() {
	}

	public static void register() {
		ServerEntityEvents.ENTITY_LOAD.register((entity, level) -> {
			if (entity instanceof AliceEntity alice) {
				AliceManager.of(level.getServer()).onLoad(alice);
			}
		});
		ServerLifecycleEvents.SERVER_STOPPED.register(AliceManager::forget);
		ServerPlayerEvents.JOIN.register(player -> AliceManager.of(player.level().getServer()).onJoin(player));
		ServerTickEvents.END_SERVER_TICK.register(AliceEvents::tick);

		ServerPlayerEvents.AFTER_RESPAWN.register((oldPlayer, newPlayer, alive) -> {
			if (!alive && isCompanion(newPlayer)) {
				AliceManager.of(newPlayer.level().getServer()).announceArrival("player_respawned");
			}
		});
		ServerEntityWorldChangeEvents.AFTER_PLAYER_CHANGE_WORLD.register((player, origin, destination) -> {
			AliceSavedData data = AliceSavedData.get(destination.getServer());
			if (!isCompanion(player) || data.mode() == net.alicemod.entity.CompanionMode.STAY) {
				return;
			}
			String place = destination.dimension() == Level.NETHER ? "nether" : destination.dimension() == Level.END ? "end" : "overworld";
			PlayerMemory memory = data.player(player.getUUID());
			boolean first = !place.equals("overworld") && memory.visit("dimension " + place);
			if (first) {
				memory.remember(PlayerMemory.at(
					MemoryKind.DIMENSION, "the " + place, "", net.alicemod.brain.WorldClock.day(destination), destination.getServer().overworld().getGameTime(),
					destination.dimension().identifier().toString(), player.blockPosition()
				));
			}
			AliceManager.of(destination.getServer()).announceArrival("arrive_" + place);
		});

		ServerLivingEntityEvents.AFTER_DAMAGE.register((entity, source, base, taken, blocked) -> {
			if (entity instanceof ServerPlayer player && taken > 0.0f) {
				AliceBrain brain = brain(player.level().getServer());
				if (brain != null) {
					brain.noticing().onPlayerHurt(player, source, taken);
				}
			}
		});
		ServerLivingEntityEvents.AFTER_DEATH.register((entity, source) -> {
			if (entity instanceof ServerPlayer player) {
				AliceBrain brain = brain(player.level().getServer());
				if (brain != null) {
					brain.noticing().onPlayerDied(player, source);
				}
			}
		});
		ServerEntityCombatEvents.AFTER_KILLED_OTHER_ENTITY.register((level, killer, victim, source) -> {
			AliceBrain brain = killer instanceof ServerPlayer ? brain(level.getServer()) : null;
			if (brain != null) {
				brain.noticing().onKilled((ServerPlayer) killer, victim.getType(), victim);
			}
		});
		EntitySleepEvents.START_SLEEPING.register((entity, pos) -> witness(entity, "player_sleeps"));
		EntitySleepEvents.STOP_SLEEPING.register((entity, pos) -> {
			if (entity instanceof ServerPlayer player && !player.level().isDarkOutside()) {
				AliceBrain brain = brain(player.level().getServer());
				if (brain != null && player.distanceToSqr(brain.body()) < 400.0 && brain.level() == player.level()) {
					brain.remember(player, MemoryKind.NIGHT, "a night's rest");
				}
				witness(entity, "player_wakes");
			}
		});
		ServerMessageEvents.CHAT_MESSAGE.register((message, sender, type) -> {
			String text = message.signedContent();
			if (AliceConfig.get().listensToChat && text.toLowerCase(java.util.Locale.ROOT).matches("(hey |hi |hello |ok |okay |so )?alice\\b.*")) {
				AliceBrain brain = brain(sender.level().getServer());
				if (brain != null && brain.level() == sender.level() && sender.distanceToSqr(brain.body()) < 32.0 * 32.0) {
					brain.hear(sender, text);
				}
			}
		});
	}

	private static void tick(MinecraftServer server) {
		if (server.getTickCount() % 20 != 0) {
			return;
		}
		for (ServerPlayer player : server.getPlayerList().getPlayers()) {
			PlayerActivity activity = AliceBrain.activity(player);
			activity.second(player.position());
		}
		AliceManager.of(server).everySecond();
	}

	private static void witness(LivingEntity entity, String reaction) {
		if (entity instanceof ServerPlayer player) {
			AliceBrain brain = brain(player.level().getServer());
			if (brain != null) {
				brain.noticing().witness(player, reaction, Map.of());
			}
		}
	}

	private static boolean isCompanion(ServerPlayer player) {
		UUID companion = AliceSavedData.get(player.level().getServer()).companion();
		return player.getUUID().equals(companion);
	}

	private static @Nullable AliceBrain brain(MinecraftServer server) {
		return AliceManager.of(server).brain();
	}

	/** Every statistic the game keeps passes through here, which covers nearly all a player does. */
	public static void onStat(ServerPlayer player, Stat<?> stat, int amount) {
		AliceBrain brain = amount > 0 ? brain(player.level().getServer()) : null;
		if (brain == null) {
			return;
		}
		if (stat.getType() == Stats.BLOCK_MINED) {
			brain.noticing().onBlockMined(player, (Block) stat.getValue());
		} else if (stat.getType() == Stats.ITEM_USED) {
			brain.noticing().onItemUsed(player, (Item) stat.getValue());
		} else if (stat.getType() == Stats.ITEM_CRAFTED) {
			brain.noticing().onCrafted(player, (Item) stat.getValue());
		} else if (stat.getType() == Stats.CUSTOM) {
			Object id = stat.getValue();
			if (id.equals(Stats.FISH_CAUGHT)) {
				brain.noticing().onFished(player);
			} else if (id.equals(Stats.ANIMALS_BRED)) {
				brain.noticing().witness(player, "bred_animals", Map.of());
			} else if (id.equals(Stats.TRADED_WITH_VILLAGER)) {
				brain.noticing().witness(player, "trade", Map.of());
			} else if (id.equals(Stats.ENCHANT_ITEM)) {
				brain.noticing().witness(player, "enchant", Map.of());
			} else if (id.equals(Stats.PLAY_RECORD)) {
				brain.noticing().witness(player, "music", Map.of());
			} else if (id.equals(Stats.RAID_WIN)) {
				brain.noticing().witness(player, "raid_won", Map.of());
			}
		}
	}
}
