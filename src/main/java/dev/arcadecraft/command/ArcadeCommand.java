package dev.arcadecraft.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.network.ArcadeNetworking;
import java.util.List;
import java.util.TreeMap;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;

/** {@code /arcadecraft}: config reload, leaderboards and ticket accounts. */
public final class ArcadeCommand {
	private ArcadeCommand() {
	}

	public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
		dispatcher.register(Commands.literal("arcadecraft")
				.then(Commands.literal("reload")
						.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
						.executes(context -> reload(context.getSource())))
				.then(Commands.literal("scores")
						.executes(context -> listScores(context.getSource()))
						.then(Commands.literal("reset")
								.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
								.executes(context -> resetScores(context.getSource(), null))
								.then(Commands.argument("board", StringArgumentType.greedyString())
										.suggests((context, builder) -> SharedSuggestionProvider.suggest(
												ArcadeSavedData.get(context.getSource().getServer()).boards().keySet(), builder))
										.executes(context -> resetScores(context.getSource(), StringArgumentType.getString(context, "board"))))))
				.then(Commands.literal("tickets")
						.executes(context -> showBalance(context.getSource(), context.getSource().getPlayerOrException()))
						.then(Commands.literal("add")
								.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
								.then(Commands.argument("player", EntityArgument.player())
										.then(Commands.argument("amount", IntegerArgumentType.integer(1))
												.executes(context -> addTickets(context.getSource(), EntityArgument.getPlayer(context, "player"),
														IntegerArgumentType.getInteger(context, "amount"))))))
						.then(Commands.literal("set")
								.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
								.then(Commands.argument("player", EntityArgument.player())
										.then(Commands.argument("amount", IntegerArgumentType.integer(0))
												.executes(context -> setTickets(context.getSource(), EntityArgument.getPlayer(context, "player"),
														IntegerArgumentType.getInteger(context, "amount"))))))));
	}

	private static int reload(CommandSourceStack source) {
		if (!ArcadeConfig.load()) {
			source.sendFailure(Component.translatable("command.arcadecraft.reload.failed"));
			return 0;
		}
		source.sendSuccess(() -> Component.translatable("command.arcadecraft.reload.success"), true);
		return 1;
	}

	private static int listScores(CommandSourceStack source) {
		var boards = new TreeMap<>(ArcadeSavedData.get(source.getServer()).boards());
		if (boards.isEmpty()) {
			source.sendSuccess(() -> Component.translatable("command.arcadecraft.scores.none"), false);
			return 0;
		}
		MutableComponent text = Component.translatable("command.arcadecraft.scores.title");
		for (var board : boards.entrySet()) {
			List<ScoreEntry> entries = board.getValue();
			if (!entries.isEmpty()) {
				ScoreEntry best = entries.getFirst();
				text.append("\n").append(Component.translatable("command.arcadecraft.scores.line", board.getKey(), best.name(), best.score()));
			}
		}
		source.sendSuccess(() -> text, false);
		return boards.size();
	}

	private static int resetScores(CommandSourceStack source, String board) {
		int removed = ArcadeSavedData.get(source.getServer()).clearBoards(board);
		ArcadeNetworking.broadcastLeaderboard(source.getServer(), null);
		source.sendSuccess(() -> Component.translatable("command.arcadecraft.scores.reset", removed), true);
		return removed;
	}

	private static int showBalance(CommandSourceStack source, ServerPlayer player) {
		int balance = ArcadeSavedData.get(source.getServer()).balance(player.getUUID());
		source.sendSuccess(() -> Component.translatable("command.arcadecraft.tickets", player.getDisplayName(), balance), false);
		return balance;
	}

	private static int addTickets(CommandSourceStack source, ServerPlayer player, int amount) {
		ArcadeSavedData.get(source.getServer()).deposit(player.getUUID(), amount);
		return showBalance(source, player);
	}

	private static int setTickets(CommandSourceStack source, ServerPlayer player, int amount) {
		ArcadeSavedData.get(source.getServer()).setBalance(player.getUUID(), amount);
		return showBalance(source, player);
	}
}
