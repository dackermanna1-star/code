package dev.arcadecraft.data;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.core.UUIDUtil;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;

/** World-wide arcade records: leaderboards and ticket balances. Saved with the overworld. */
public final class ArcadeSavedData extends SavedData {
	public static final int BOARD_SIZE = 10;
	private static final int MAX_BALANCE = 999_999_999;

	private static final Codec<ArcadeSavedData> CODEC = RecordCodecBuilder.create(instance -> instance.group(
			Codec.unboundedMap(Codec.STRING, ScoreEntry.CODEC.listOf()).optionalFieldOf("boards", Map.of()).forGetter(data -> data.boards),
			Codec.unboundedMap(UUIDUtil.STRING_CODEC, Codec.INT).optionalFieldOf("tickets", Map.of()).forGetter(data -> data.tickets))
			.apply(instance, ArcadeSavedData::new));
	private static final SavedDataType<ArcadeSavedData> TYPE = new SavedDataType<>("arcadecraft", ArcadeSavedData::new, CODEC, null);

	private final Map<String, List<ScoreEntry>> boards = new HashMap<>();
	private final Map<UUID, Integer> tickets = new HashMap<>();

	private ArcadeSavedData() {
	}

	private ArcadeSavedData(Map<String, List<ScoreEntry>> boards, Map<UUID, Integer> tickets) {
		this.boards.putAll(boards);
		this.tickets.putAll(tickets);
	}

	public static ArcadeSavedData get(MinecraftServer server) {
		return server.overworld().getDataStorage().computeIfAbsent(TYPE);
	}

	public Map<String, List<ScoreEntry>> boards() {
		return boards;
	}

	public List<ScoreEntry> board(String id) {
		return boards.getOrDefault(id, List.of());
	}

	/**
	 * Records a score if it beats the player's personal best.
	 *
	 * @return the player's new rank starting at 1, or 0 when the board did not change
	 */
	public int submit(String id, UUID player, String name, int score) {
		if (score <= 0) {
			return 0;
		}
		List<ScoreEntry> entries = new ArrayList<>(board(id));
		for (ScoreEntry entry : entries) {
			if (entry.player().equals(player) && entry.score() >= score) {
				return 0;
			}
		}
		entries.removeIf(entry -> entry.player().equals(player));
		int rank = 0;
		while (rank < entries.size() && entries.get(rank).score() >= score) {
			rank++;
		}
		if (rank >= BOARD_SIZE) {
			return 0;
		}
		entries.add(rank, new ScoreEntry(player, name, score));
		boards.put(id, List.copyOf(entries.subList(0, Math.min(BOARD_SIZE, entries.size()))));
		setDirty();
		return rank + 1;
	}

	/** Clears one board, or every board when {@code id} is null. Returns the number of boards removed. */
	public int clearBoards(String id) {
		int removed = id == null ? boards.size() : boards.containsKey(id) ? 1 : 0;
		if (id == null) {
			boards.clear();
		} else {
			boards.remove(id);
		}
		if (removed > 0) {
			setDirty();
		}
		return removed;
	}

	public int balance(UUID player) {
		return tickets.getOrDefault(player, 0);
	}

	public int setBalance(UUID player, int amount) {
		int value = Math.clamp(amount, 0, MAX_BALANCE);
		if (value == 0) {
			tickets.remove(player);
		} else {
			tickets.put(player, value);
		}
		setDirty();
		return value;
	}

	public int deposit(UUID player, int amount) {
		return setBalance(player, (int) Math.min(MAX_BALANCE, (long) balance(player) + amount));
	}

	/** Takes tickets from an account; fails without side effects when the balance is too low. */
	public boolean withdraw(UUID player, int amount) {
		if (amount < 0 || balance(player) < amount) {
			return false;
		}
		setBalance(player, balance(player) - amount);
		return true;
	}
}
