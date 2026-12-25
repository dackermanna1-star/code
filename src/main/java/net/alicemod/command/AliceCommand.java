package net.alicemod.command;

import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import java.util.Locale;
import java.util.Map;
import net.alicemod.brain.AliceBrain;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.dialogue.DialogueLibrary;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.alicemod.memory.Bond;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.memory.RelationshipLevel;
import net.alicemod.world.AliceManager;
import net.alicemod.world.AliceSavedData;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/** {@code /alice}: calling her for everyone, and looking inside her head for operators. */
public final class AliceCommand {
	private AliceCommand() {
	}

	public static void register() {
		CommandRegistrationCallback.EVENT.register((dispatcher, registries, environment) -> dispatcher.register(
			Commands.literal("alice")
				.then(Commands.literal("call").executes(context -> call(context.getSource())))
				.then(Commands.literal("status").executes(context -> status(context.getSource())))
				.then(Commands.literal("summon").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS)).executes(context -> summon(context.getSource())))
				.then(Commands.literal("react").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS)).then(
					Commands.argument("reaction", StringArgumentType.word())
						.suggests((context, builder) -> SharedSuggestionProvider.suggest(DialogueLibrary.current().topics().keySet().stream().filter(t -> t.startsWith("react.")).map(t -> t.substring(6)), builder))
						.executes(context -> withBrain(context.getSource(), brain -> brain.reactions().react(StringArgumentType.getString(context, "reaction"), Map.of(), context.getSource().getPlayer())))
				))
				.then(Commands.literal("emotion").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS)).then(
					Commands.argument("emotion", StringArgumentType.word())
						.suggests((context, builder) -> SharedSuggestionProvider.suggest(java.util.Arrays.stream(Emotion.values()).map(Emotion::id), builder))
						.executes(context -> withBrain(context.getSource(), brain -> {
							Emotion emotion = Emotion.byName(StringArgumentType.getString(context, "emotion"));
							if (emotion != null) {
								brain.emotions().feel(emotion, 1.0f, 200, 3);
							}
						}))
				))
				.then(Commands.literal("gesture").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS)).then(
					Commands.argument("gesture", StringArgumentType.word())
						.suggests((context, builder) -> SharedSuggestionProvider.suggest(java.util.Arrays.stream(Gesture.values()).map(Gesture::id), builder))
						.executes(context -> withBrain(context.getSource(), brain -> {
							Gesture gesture = Gesture.byName(StringArgumentType.getString(context, "gesture"));
							if (gesture != null) {
								brain.body().playGesture(gesture);
							}
						}))
				))
				.then(Commands.literal("relationship").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS)).then(
					Commands.argument("level", StringArgumentType.word())
						.suggests((context, builder) -> SharedSuggestionProvider.suggest(java.util.Arrays.stream(RelationshipLevel.values()).map(RelationshipLevel::id), builder))
						.executes(context -> {
							ServerPlayer player = context.getSource().getPlayerOrException();
							RelationshipLevel level = RelationshipLevel.valueOf(StringArgumentType.getString(context, "level").toUpperCase(Locale.ROOT));
							AliceSavedData.get(context.getSource().getServer()).player(player.getUUID()).forceLevel(level);
							context.getSource().sendSuccess(() -> Component.translatable("alice.command.relationship", Component.translatable(level.translationKey())), true);
							return 1;
						})
				))
		));
	}

	private static int withBrain(CommandSourceStack source, java.util.function.Consumer<AliceBrain> action) {
		AliceBrain brain = AliceManager.of(source.getServer()).brain();
		if (brain == null) {
			source.sendFailure(Component.translatable("alice.command.absent"));
			return 0;
		}
		action.accept(brain);
		return 1;
	}

	private static int call(CommandSourceStack source) throws CommandSyntaxException {
		AliceManager.of(source.getServer()).requestTalk(source.getPlayerOrException());
		return 1;
	}

	/** Makes the caller her companion and brings her here, wherever she was. */
	private static int summon(CommandSourceStack source) throws CommandSyntaxException {
		ServerPlayer player = source.getPlayerOrException();
		AliceSavedData data = AliceSavedData.get(source.getServer());
		data.setCompanion(player.getUUID());
		data.setMode(CompanionMode.FOLLOW);
		AliceManager manager = AliceManager.of(source.getServer());
		AliceEntity body = manager.alice();
		if (body != null) {
			manager.bringAlong(body, player);
			return 1;
		}
		return manager.arrive(player) == null ? 0 : 1;
	}

	private static int status(CommandSourceStack source) throws CommandSyntaxException {
		ServerPlayer player = source.getPlayerOrException();
		AliceSavedData data = AliceSavedData.get(source.getServer());
		PlayerMemory memory = data.player(player.getUUID());
		AliceBrain brain = AliceManager.of(source.getServer()).brain();
		source.sendSuccess(() -> Component.translatable(
			"alice.command.status", Component.translatable(memory.level().translationKey()), Math.round(memory.bond().get(Bond.Axis.TRUST)), Math.round(memory.bond().get(Bond.Axis.AFFECTION)),
			Math.round(memory.bond().get(Bond.Axis.FAMILIARITY)), memory.daysTogether(), memory.memories().size()
		), false);
		if (brain != null) {
			source.sendSuccess(() -> Component.translatable("alice.command.mood", Component.translatable(brain.emotions().shown().translationKey()), data.mode().name().toLowerCase(Locale.ROOT)), false);
		} else {
			source.sendSuccess(() -> Component.translatable("alice.command.absent"), false);
		}
		return 1;
	}
}
