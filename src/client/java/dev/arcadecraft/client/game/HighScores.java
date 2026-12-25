package dev.arcadecraft.client.game;

import dev.arcadecraft.data.ScoreEntry;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Client copy of the world's leaderboards, kept up to date by the server. */
public final class HighScores {
	private static final Map<String, List<ScoreEntry>> BOARDS = new HashMap<>();

	private HighScores() {
	}

	public static void apply(boolean replace, Map<String, List<ScoreEntry>> boards) {
		if (replace) {
			BOARDS.clear();
		}
		BOARDS.putAll(boards);
	}

	public static List<ScoreEntry> board(String id) {
		return BOARDS.getOrDefault(id, List.of());
	}

	public static int best(String id) {
		List<ScoreEntry> entries = board(id);
		return entries.isEmpty() ? 0 : entries.getFirst().score();
	}

	public static void clear() {
		BOARDS.clear();
	}
}
