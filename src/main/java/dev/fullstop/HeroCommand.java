package dev.fullstop;

import com.mojang.brigadier.arguments.BoolArgumentType;
import dev.fullstop.entity.RunOnEntity;
import java.util.Collection;
import java.util.List;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/** /fullstop become|revert [players], /fullstop terrain &lt;bool&gt;, /fullstop boss */
final class HeroCommand {
	private HeroCommand() {
	}

	static void init() {
		CommandRegistrationCallback.EVENT.register((dispatcher, access, env) -> dispatcher.register(Commands.literal("fullstop")
			.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
			.then(Commands.literal("become")
				.executes(c -> toggle(c.getSource(), List.of(c.getSource().getPlayerOrException()), true))
				.then(Commands.argument("players", EntityArgument.players()).executes(c -> toggle(c.getSource(), EntityArgument.getPlayers(c, "players"), true))))
			.then(Commands.literal("revert")
				.executes(c -> toggle(c.getSource(), List.of(c.getSource().getPlayerOrException()), false))
				.then(Commands.argument("players", EntityArgument.players()).executes(c -> toggle(c.getSource(), EntityArgument.getPlayers(c, "players"), false))))
			.then(Commands.literal("terrain").then(Commands.argument("enabled", BoolArgumentType.bool()).executes(c -> {
				boolean on = BoolArgumentType.getBool(c, "enabled");
				Config.get().terrainDamage = on;
				Config.save();
				c.getSource().sendSuccess(() -> Component.translatable(on ? "command.fullstop.terrain.on" : "command.fullstop.terrain.off"), true);
				return 1;
			})))
			.then(Commands.literal("boss").executes(c -> {
				RunOnEntity.summon(c.getSource().getLevel(), c.getSource().getPosition().add(c.getSource().getPlayerOrException().getLookAngle().horizontal().scale(16)));
				return 1;
			}))));
	}

	private static int toggle(CommandSourceStack source, Collection<ServerPlayer> players, boolean hero) {
		players.forEach(p -> HeroServer.transform(p, hero));
		source.sendSuccess(() -> Component.translatable(hero ? "command.fullstop.become" : "command.fullstop.revert", players.size()), true);
		return players.size();
	}
}
