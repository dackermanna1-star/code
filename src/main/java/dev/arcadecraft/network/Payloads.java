package dev.arcadecraft.network;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.sim.PrizePit;
import it.unimi.dsi.fastutil.ints.IntList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Every packet ArcadeCraft sends. */
public final class Payloads {
	/** Most frames a client may batch into one packet; it normally sends three per tick. */
	public static final int MAX_INPUT_BATCH = 240;

	private Payloads() {
	}

	private static <T extends CustomPacketPayload> CustomPacketPayload.Type<T> type(String name) {
		return new CustomPacketPayload.Type<>(ArcadeCraft.id(name));
	}

	// --- client to server ---

	/** Presses start. {@code option} selects the cabinet game and mode. */
	public record StartGame(BlockPos pos, int option) implements CustomPacketPayload {
		public static final Type<StartGame> TYPE = Payloads.type("start_game");
		public static final StreamCodec<RegistryFriendlyByteBuf, StartGame> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, StartGame::pos, ByteBufCodecs.VAR_INT, StartGame::option, StartGame::new);

		@Override
		public Type<StartGame> type() {
			return TYPE;
		}
	}

	/** Recorded input frames of the running game. */
	public record GameInput(BlockPos pos, int session, int firstFrame, IntList frames) implements CustomPacketPayload {
		public static final Type<GameInput> TYPE = Payloads.type("game_input");
		public static final StreamCodec<RegistryFriendlyByteBuf, GameInput> CODEC = StreamCodec.ofMember((payload, buffer) -> {
			buffer.writeBlockPos(payload.pos);
			buffer.writeVarInt(payload.session);
			buffer.writeVarInt(payload.firstFrame);
			FrameCodec.write(buffer, payload.frames);
		}, buffer -> new GameInput(buffer.readBlockPos(), buffer.readVarInt(), buffer.readVarInt(), FrameCodec.read(buffer, MAX_INPUT_BATCH)));

		@Override
		public Type<GameInput> type() {
			return TYPE;
		}
	}

	/** Steps away from the machine. */
	public record LeaveMachine(BlockPos pos) implements CustomPacketPayload {
		public static final Type<LeaveMachine> TYPE = Payloads.type("leave_machine");
		public static final StreamCodec<RegistryFriendlyByteBuf, LeaveMachine> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, LeaveMachine::pos, LeaveMachine::new);

		@Override
		public Type<LeaveMachine> type() {
			return TYPE;
		}
	}

	/** Asks for the game already in progress on a machine that just came into view. */
	public record RequestSession(BlockPos pos) implements CustomPacketPayload {
		public static final Type<RequestSession> TYPE = Payloads.type("request_session");
		public static final StreamCodec<RegistryFriendlyByteBuf, RequestSession> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, RequestSession::pos, RequestSession::new);

		@Override
		public Type<RequestSession> type() {
			return TYPE;
		}
	}

	/** Buys an offer from the open redemption menu. */
	public record RedeemPrize(int containerId, int offer) implements CustomPacketPayload {
		public static final Type<RedeemPrize> TYPE = Payloads.type("redeem_prize");
		public static final StreamCodec<RegistryFriendlyByteBuf, RedeemPrize> CODEC = StreamCodec.composite(
				ByteBufCodecs.CONTAINER_ID, RedeemPrize::containerId, ByteBufCodecs.VAR_INT, RedeemPrize::offer, RedeemPrize::new);

		@Override
		public Type<RedeemPrize> type() {
			return TYPE;
		}
	}

	// --- server to client ---

	/** Puts the receiving player in front of the machine. */
	public record OpenMachine(BlockPos pos) implements CustomPacketPayload {
		public static final Type<OpenMachine> TYPE = Payloads.type("open_machine");
		public static final StreamCodec<RegistryFriendlyByteBuf, OpenMachine> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, OpenMachine::pos, OpenMachine::new);

		@Override
		public Type<OpenMachine> type() {
			return TYPE;
		}
	}

	/**
	 * Everything needed to run a game locally, including the inputs so far for late spectators.
	 *
	 * @param verdict claw grip outcome if the server already decided it, else {@link GameSession#NO_VERDICT}
	 * @param prizes  claw machine pile at the start of the turn
	 */
	public record SessionStart(BlockPos pos, int session, UUID player, String playerName, long seed, int option, int difficulty,
			int verdict, List<PrizePit.Prize> prizes, IntList history) implements CustomPacketPayload {
		public static final Type<SessionStart> TYPE = Payloads.type("session_start");
		public static final StreamCodec<RegistryFriendlyByteBuf, SessionStart> CODEC = StreamCodec.ofMember((payload, buffer) -> {
			buffer.writeBlockPos(payload.pos);
			buffer.writeVarInt(payload.session);
			buffer.writeUUID(payload.player);
			buffer.writeUtf(payload.playerName);
			buffer.writeLong(payload.seed);
			buffer.writeVarInt(payload.option);
			buffer.writeByte(payload.difficulty);
			buffer.writeInt(payload.verdict);
			buffer.writeCollection(payload.prizes, (out, prize) -> {
				out.writeVarInt(prize.slot());
				out.writeFloat(prize.x());
				out.writeFloat(prize.y());
				out.writeFloat(prize.z());
				out.writeFloat(prize.pitch());
				out.writeFloat(prize.yaw());
				out.writeFloat(prize.roll());
			});
			FrameCodec.write(buffer, payload.history);
		}, buffer -> new SessionStart(buffer.readBlockPos(), buffer.readVarInt(), buffer.readUUID(), buffer.readUtf(), buffer.readLong(),
				buffer.readVarInt(), buffer.readByte(), buffer.readInt(),
				buffer.readList(in -> new PrizePit.Prize(in.readVarInt(), in.readFloat(), in.readFloat(), in.readFloat(), in.readFloat(), in.readFloat(), in.readFloat())),
				FrameCodec.read(buffer, GameSession.MAX_FRAMES)));

		@Override
		public Type<SessionStart> type() {
			return TYPE;
		}
	}

	/** Relays the player's inputs to spectators. */
	public record SessionInput(BlockPos pos, int session, int firstFrame, IntList frames) implements CustomPacketPayload {
		public static final Type<SessionInput> TYPE = Payloads.type("session_input");
		public static final StreamCodec<RegistryFriendlyByteBuf, SessionInput> CODEC = StreamCodec.ofMember((payload, buffer) -> {
			buffer.writeBlockPos(payload.pos);
			buffer.writeVarInt(payload.session);
			buffer.writeVarInt(payload.firstFrame);
			FrameCodec.write(buffer, payload.frames);
		}, buffer -> new SessionInput(buffer.readBlockPos(), buffer.readVarInt(), buffer.readVarInt(), FrameCodec.read(buffer, MAX_INPUT_BATCH)));

		@Override
		public Type<SessionInput> type() {
			return TYPE;
		}
	}

	/** The server's decision whether a claw grab holds. */
	public record ClawVerdict(BlockPos pos, int session, int slipFrame) implements CustomPacketPayload {
		public static final Type<ClawVerdict> TYPE = Payloads.type("claw_verdict");
		public static final StreamCodec<RegistryFriendlyByteBuf, ClawVerdict> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, ClawVerdict::pos, ByteBufCodecs.VAR_INT, ClawVerdict::session, ByteBufCodecs.INT, ClawVerdict::slipFrame, ClawVerdict::new);

		@Override
		public Type<ClawVerdict> type() {
			return TYPE;
		}
	}

	/** Final result as computed by the server. */
	public record SessionEnd(BlockPos pos, int session, int score, int rank, int tickets) implements CustomPacketPayload {
		public static final Type<SessionEnd> TYPE = Payloads.type("session_end");
		public static final StreamCodec<RegistryFriendlyByteBuf, SessionEnd> CODEC = StreamCodec.composite(
				BlockPos.STREAM_CODEC, SessionEnd::pos, ByteBufCodecs.VAR_INT, SessionEnd::session, ByteBufCodecs.VAR_INT, SessionEnd::score,
				ByteBufCodecs.VAR_INT, SessionEnd::rank, ByteBufCodecs.VAR_INT, SessionEnd::tickets, SessionEnd::new);

		@Override
		public Type<SessionEnd> type() {
			return TYPE;
		}
	}

	/** Leaderboard contents; only the listed boards change unless {@code replace} is set. */
	public record Leaderboards(boolean replace, Map<String, List<ScoreEntry>> boards) implements CustomPacketPayload {
		public static final Type<Leaderboards> TYPE = Payloads.type("leaderboards");
		public static final StreamCodec<RegistryFriendlyByteBuf, Leaderboards> CODEC = StreamCodec.composite(
				ByteBufCodecs.BOOL, Leaderboards::replace,
				ByteBufCodecs.map(HashMap::new, ByteBufCodecs.STRING_UTF8, ScoreEntry.LIST_CODEC), Leaderboards::boards, Leaderboards::new);

		@Override
		public Type<Leaderboards> type() {
			return TYPE;
		}
	}

	/** The receiving player's ticket account. */
	public record TicketBalance(int balance) implements CustomPacketPayload {
		public static final Type<TicketBalance> TYPE = Payloads.type("ticket_balance");
		public static final StreamCodec<RegistryFriendlyByteBuf, TicketBalance> CODEC = StreamCodec.composite(
				ByteBufCodecs.VAR_INT, TicketBalance::balance, TicketBalance::new);

		@Override
		public Type<TicketBalance> type() {
			return TYPE;
		}
	}
}
