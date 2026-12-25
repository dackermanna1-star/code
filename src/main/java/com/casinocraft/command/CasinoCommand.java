package com.casinocraft.command;

import com.casinocraft.config.CasinoConfig;
import com.casinocraft.currency.Money;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.ledger.PlayerRecord;
import com.casinocraft.network.CasinoNetworking;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.LongArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.ChatFormatting;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/** {@code /casino stats}, {@code /casino jackpot} and the operator commands {@code jackpot set} and {@code reload}. */
public final class CasinoCommand {
	private CasinoCommand() {
	}

	public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
		LiteralArgumentBuilder<CommandSourceStack> set = Commands.literal("set").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS));
		for (Jackpot jackpot : Jackpot.values()) {
			set.then(Commands.literal(jackpot.id()).then(Commands.argument("amount", LongArgumentType.longArg(0, 1_000_000_000L))
				.executes(context -> setJackpot(context.getSource(), jackpot, LongArgumentType.getLong(context, "amount")))));
		}
		dispatcher.register(Commands.literal("casino")
			.then(Commands.literal("stats")
				.executes(context -> stats(context.getSource(), context.getSource().getPlayerOrException()))
				.then(Commands.argument("player", EntityArgument.player())
					.executes(context -> stats(context.getSource(), EntityArgument.getPlayer(context, "player")))))
			.then(Commands.literal("jackpot").executes(context -> showJackpots(context.getSource())).then(set))
			.then(Commands.literal("reload").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
				.executes(context -> reload(context.getSource()))));
	}

	private static int stats(CommandSourceStack source, ServerPlayer player) throws CommandSyntaxException {
		PlayerRecord record = CasinoLedger.get(source.getServer()).record(player.getUUID());
		if (record.wagered() == 0) {
			source.sendSuccess(() -> Component.translatable("commands.casinocraft.stats.none", player.getDisplayName()), false);
			return 0;
		}
		source.sendSuccess(() -> Component.translatable("commands.casinocraft.stats.header", player.getDisplayName()).withStyle(ChatFormatting.GOLD), false);
		line(source, "wagered", Money.text(record.wagered()));
		line(source, "won", Money.text(record.won()));
		long net = record.won() - record.wagered();
		line(source, "net", Component.literal((net < 0 ? "-" : "+") + Money.format(Math.abs(net))).withStyle(net < 0 ? ChatFormatting.RED : ChatFormatting.GREEN));
		line(source, "biggest", Money.text(record.biggestWin()));
		line(source, "jackpots", Component.literal(Integer.toString(record.jackpots())));
		return 1;
	}

	private static void line(CommandSourceStack source, String key, Component value) {
		source.sendSuccess(() -> Component.literal("  ").append(Component.translatable("gui.casinocraft.stats." + key, value)), false);
	}

	private static int showJackpots(CommandSourceStack source) {
		CasinoLedger ledger = CasinoLedger.get(source.getServer());
		source.sendSuccess(() -> Component.translatable("commands.casinocraft.jackpot.query",
			Money.text(ledger.jackpot(Jackpot.SLOTS)), Money.text(ledger.jackpot(Jackpot.COIN_PUSHER))), false);
		return 1;
	}

	private static int setJackpot(CommandSourceStack source, Jackpot jackpot, long amount) {
		CasinoLedger.get(source.getServer()).setJackpot(jackpot, amount);
		source.sendSuccess(() -> Component.translatable("commands.casinocraft.jackpot.set", jackpot.id(), Money.text(amount)), true);
		return 1;
	}

	private static int reload(CommandSourceStack source) {
		if (!CasinoConfig.reload()) {
			source.sendFailure(Component.translatable("commands.casinocraft.reload.failed"));
			return 0;
		}
		CasinoNetworking.broadcastRules(source.getServer());
		source.sendSuccess(() -> Component.translatable("commands.casinocraft.reload"), true);
		return 1;
	}
}
