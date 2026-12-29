package dev.ashlar.hud;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.numbers.NumberFormat;
import net.minecraft.network.chat.numbers.StyledFormat;
import net.minecraft.world.scores.DisplaySlot;
import net.minecraft.world.scores.Objective;
import net.minecraft.world.scores.PlayerScoreEntry;
import net.minecraft.world.scores.PlayerTeam;
import net.minecraft.world.scores.Scoreboard;

/**
 * The scoreboard sidebar. Text keeps the game's own font because servers align their sidebars with
 * it; only the panel is new. Rows are collected once per tick.
 */
final class ScoreboardView {
	private static final int MAX_ROWS = 15;
	private static final int LINE = 10;
	private static final int PADDING = 5;
	private static final int HEADER = 14;
	private static final Comparator<PlayerScoreEntry> ORDER = Comparator.comparing(PlayerScoreEntry::value).reversed()
			.thenComparing(PlayerScoreEntry::owner, String.CASE_INSENSITIVE_ORDER);

	private record Row(Component name, Component score, int scoreWidth) {
	}

	private final List<Row> rows = new ArrayList<>(MAX_ROWS);
	private @Nullable Component title;
	private int width;

	void tick(Minecraft minecraft, Font font) {
		this.title = null;
		this.rows.clear();
		Objective objective = findObjective(minecraft);

		if (objective == null) {
			return;
		}

		Scoreboard scoreboard = objective.getScoreboard();
		NumberFormat format = objective.numberFormatOrDefault(StyledFormat.SIDEBAR_DEFAULT);
		scoreboard.listPlayerScores(objective).stream().filter(entry -> !entry.isHidden()).sorted(ORDER).limit(MAX_ROWS).forEach(entry -> {
			PlayerTeam team = scoreboard.getPlayersTeam(entry.owner());
			this.add(font, PlayerTeam.formatNameForTeam(team, entry.ownerName()), entry.formatValue(format));
		});
		this.finish(font, objective.getDisplayName());
	}

	void fillSample(Font font) {
		this.rows.clear();
		this.add(font, Component.literal("Alex"), Component.literal("12"));
		this.add(font, Component.literal("Steve"), Component.literal("9"));
		this.add(font, Component.literal("Zuri"), Component.literal("7"));
		this.finish(font, HudPart.SCOREBOARD.label());
	}

	private void add(Font font, Component name, Component score) {
		this.rows.add(new Row(name, score, AshlarConfig.SCORE_NUMBERS.on() ? font.width(score) : 0));
	}

	private void finish(Font font, Component objectiveTitle) {
		this.title = objectiveTitle;
		this.width = font.width(objectiveTitle);

		for (Row row : this.rows) {
			this.width = Math.max(this.width, font.width(row.name) + (row.scoreWidth > 0 ? row.scoreWidth + 8 : 0));
		}
	}

	private static @Nullable Objective findObjective(Minecraft minecraft) {
		if (minecraft.level == null || minecraft.player == null) {
			return null;
		}

		Scoreboard scoreboard = minecraft.level.getScoreboard();
		PlayerTeam team = scoreboard.getPlayersTeam(minecraft.player.getScoreboardName());

		if (team != null) {
			DisplaySlot teamSlot = DisplaySlot.teamColorToSlot(team.getColor());
			Objective objective = teamSlot == null ? null : scoreboard.getDisplayObjective(teamSlot);

			if (objective != null) {
				return objective;
			}
		}

		return scoreboard.getDisplayObjective(DisplaySlot.SIDEBAR);
	}

	boolean isEmpty() {
		return this.title == null;
	}

	int width() {
		return this.width + PADDING * 2;
	}

	int height() {
		return HEADER + 1 + this.rows.size() * LINE + 3;
	}

	void draw(Canvas canvas, Font font) {
		if (this.title == null) {
			return;
		}

		Palette palette = Palette.get();
		int panel = this.width();
		int body = this.height() - HEADER - 1;
		canvas.face(0.0F, 0.0F, panel, HEADER, Radius.CONTROL, palette.hudFaceSelected, palette.hudEdge, 0);
		canvas.face(0.0F, HEADER + 1, panel, body, Radius.CONTROL, palette.hudFace, palette.hudEdge, 0x30000000);
		canvas.text(this.title, (panel - font.width(this.title)) / 2, 3, palette.hudText);

		for (int i = 0; i < this.rows.size(); i++) {
			Row row = this.rows.get(i);
			int y = HEADER + 4 + i * LINE;
			canvas.text(row.name, PADDING, y, palette.hudText);

			if (row.scoreWidth > 0) {
				canvas.text(row.score, panel - PADDING - row.scoreWidth, y, palette.hudTextMuted);
			}
		}
	}
}
