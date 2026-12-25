package dev.arcadecraft.network;

import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.menu.RedemptionMenu;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.block.entity.BlockEntity;
import org.jspecify.annotations.Nullable;

/** Packet registration and the server-side handlers. Every client request is validated here first. */
public final class ArcadeNetworking {
	/** Extra reach on top of the block interaction range; machines are up to three blocks deep. */
	private static final double REACH_PADDING = 4;
	private static final double SPECTATE_RANGE = 160;

	private ArcadeNetworking() {
	}

	public static void registerCommon() {
		PayloadTypeRegistry.playC2S().register(Payloads.StartGame.TYPE, Payloads.StartGame.CODEC);
		PayloadTypeRegistry.playC2S().register(Payloads.GameInput.TYPE, Payloads.GameInput.CODEC);
		PayloadTypeRegistry.playC2S().register(Payloads.LeaveMachine.TYPE, Payloads.LeaveMachine.CODEC);
		PayloadTypeRegistry.playC2S().register(Payloads.RequestSession.TYPE, Payloads.RequestSession.CODEC);
		PayloadTypeRegistry.playC2S().register(Payloads.RedeemPrize.TYPE, Payloads.RedeemPrize.CODEC);
		PayloadTypeRegistry.playS2C().register(Payloads.OpenMachine.TYPE, Payloads.OpenMachine.CODEC);
		// Long games carry a long input history, which can exceed the default packet size.
		PayloadTypeRegistry.playS2C().registerLarge(Payloads.SessionStart.TYPE, Payloads.SessionStart.CODEC, 4 * 1024 * 1024);
		PayloadTypeRegistry.playS2C().register(Payloads.SessionInput.TYPE, Payloads.SessionInput.CODEC);
		PayloadTypeRegistry.playS2C().register(Payloads.ClawVerdict.TYPE, Payloads.ClawVerdict.CODEC);
		PayloadTypeRegistry.playS2C().register(Payloads.SessionEnd.TYPE, Payloads.SessionEnd.CODEC);
		PayloadTypeRegistry.playS2C().register(Payloads.Leaderboards.TYPE, Payloads.Leaderboards.CODEC);
		PayloadTypeRegistry.playS2C().register(Payloads.TicketBalance.TYPE, Payloads.TicketBalance.CODEC);

		ServerPlayNetworking.registerGlobalReceiver(Payloads.StartGame.TYPE, (payload, context) -> {
			GameMachineBlockEntity machine = reachableMachine(context.player(), payload.pos());
			if (machine != null) {
				machine.startGame(context.player(), payload.option());
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(Payloads.GameInput.TYPE, (payload, context) -> {
			GameMachineBlockEntity machine = reachableMachine(context.player(), payload.pos());
			if (machine != null) {
				machine.receiveInput(context.player(), payload.session(), payload.firstFrame(), payload.frames());
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(Payloads.LeaveMachine.TYPE, (payload, context) -> {
			// Leaving is always allowed, even when the player was already moved out of reach.
			if (loadedMachine(context.player(), payload.pos()) instanceof GameMachineBlockEntity machine) {
				machine.leave(context.player());
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(Payloads.RequestSession.TYPE, (payload, context) -> {
			if (payload.pos().closerToCenterThan(context.player().position(), SPECTATE_RANGE)
					&& loadedMachine(context.player(), payload.pos()) instanceof GameMachineBlockEntity machine) {
				machine.sendSessionTo(context.player());
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(Payloads.RedeemPrize.TYPE, (payload, context) -> {
			ServerPlayer player = context.player();
			if (player.containerMenu instanceof RedemptionMenu menu && menu.containerId == payload.containerId() && menu.stillValid(player)) {
				menu.redeem(player, payload.offer());
			}
		});
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> {
			if (ServerPlayNetworking.canSend(handler, Payloads.Leaderboards.TYPE)) {
				sender.sendPacket(new Payloads.Leaderboards(true, new HashMap<>(ArcadeSavedData.get(server).boards())));
			}
		});
	}

	private static @Nullable BlockEntity loadedMachine(ServerPlayer player, BlockPos pos) {
		ServerLevel level = player.level();
		return level.isLoaded(pos) ? level.getBlockEntity(pos) : null;
	}

	private static @Nullable GameMachineBlockEntity reachableMachine(ServerPlayer player, BlockPos pos) {
		return player.isWithinBlockInteractionRange(pos, REACH_PADDING) && loadedMachine(player, pos) instanceof GameMachineBlockEntity machine ? machine : null;
	}

	/** Sends to everyone who can see the machine, optionally skipping one player. */
	public static void broadcast(BlockEntity machine, CustomPacketPayload payload, @Nullable ServerPlayer except) {
		for (ServerPlayer player : PlayerLookup.tracking(machine)) {
			if (player != except) {
				send(player, payload);
			}
		}
	}

	public static void send(ServerPlayer player, CustomPacketPayload payload) {
		if (ServerPlayNetworking.canSend(player, payload.type())) {
			ServerPlayNetworking.send(player, payload);
		}
	}

	/** Pushes one board, or all of them when {@code board} is null, to every player. */
	public static void broadcastLeaderboard(MinecraftServer server, @Nullable String board) {
		ArcadeSavedData data = ArcadeSavedData.get(server);
		Map<String, List<ScoreEntry>> boards = board == null ? new HashMap<>(data.boards()) : new HashMap<>(Map.of(board, data.board(board)));
		Payloads.Leaderboards payload = new Payloads.Leaderboards(board == null, boards);
		for (ServerPlayer player : PlayerLookup.all(server)) {
			send(player, payload);
		}
	}
}
