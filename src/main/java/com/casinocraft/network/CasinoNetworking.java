package com.casinocraft.network;

import com.casinocraft.config.ClientRules;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import org.jspecify.annotations.Nullable;

/** Packet registration and the server's side of the conversation. */
public final class CasinoNetworking {
	private static final int JACKPOT_INTERVAL = 20;
	private static final MachineAction[] ACTIONS = MachineAction.values();

	/** Last jackpot values broadcast by the running server. */
	private static @Nullable JackpotPayload lastJackpots;

	private CasinoNetworking() {
	}

	public static void registerServer() {
		PayloadTypeRegistry.playC2S().register(MachineActionPayload.TYPE, MachineActionPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(MenuDataPayload.TYPE, MenuDataPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(JackpotPayload.TYPE, JackpotPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(NoticePayload.TYPE, NoticePayload.CODEC);
		PayloadTypeRegistry.playS2C().register(PusherSyncPayload.TYPE, PusherSyncPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(ClientRules.TYPE, ClientRules.CODEC);

		ServerPlayNetworking.registerGlobalReceiver(MachineActionPayload.TYPE, (payload, context) -> {
			ServerPlayer player = context.player();
			if (payload.action() >= 0 && payload.action() < ACTIONS.length && !player.isSpectator()
				&& player.containerMenu instanceof MachineMenu menu && menu.containerId == payload.containerId()) {
				menu.handle(player, ACTIONS[payload.action()], payload.a(), payload.b());
			}
		});
	}

	/** Sends a packet unless the receiver does not have the mod installed. */
	public static void send(ServerPlayer player, CustomPacketPayload payload) {
		if (ServerPlayNetworking.canSend(player, payload.type())) {
			ServerPlayNetworking.send(player, payload);
		}
	}

	public static void sendWelcome(ServerPlayer player) {
		send(player, ClientRules.current());
		send(player, jackpots(player.level().getServer()));
	}

	public static void broadcastRules(MinecraftServer server) {
		ClientRules rules = ClientRules.current();
		PlayerLookup.all(server).forEach(player -> send(player, rules));
	}

	public static void sendMenuData(ServerPlayer player, int containerId, long[] values) {
		send(player, new MenuDataPayload(containerId, values));
	}

	/** Shows a message on the machine's display if the player has one open, or above the hotbar otherwise. */
	public static void notice(ServerPlayer player, Component message) {
		if (player.containerMenu instanceof MachineMenu) {
			send(player, new NoticePayload(message));
		} else {
			player.displayClientMessage(message, true);
		}
	}

	private static JackpotPayload jackpots(MinecraftServer server) {
		CasinoLedger ledger = CasinoLedger.get(server);
		return new JackpotPayload(ledger.jackpot(Jackpot.SLOTS), ledger.jackpot(Jackpot.COIN_PUSHER));
	}

	/** Broadcasts the jackpots at most once per second and only when they changed. */
	public static void tickJackpots(MinecraftServer server) {
		if (server.getTickCount() % JACKPOT_INTERVAL == 0) {
			JackpotPayload current = jackpots(server);
			if (!current.equals(lastJackpots)) {
				lastJackpots = current;
				PlayerLookup.all(server).forEach(player -> send(player, current));
			}
		}
	}
}
