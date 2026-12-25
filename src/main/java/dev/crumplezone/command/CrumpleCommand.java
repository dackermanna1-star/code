package dev.crumplezone.command;

import java.util.Comparator;
import java.util.List;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.DoubleArgumentType;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.entity.CarManager;
import dev.crumplezone.item.CarItem;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.world.phys.Vec3;

/** Toys for people with operator rights: /crumplezone. */
public final class CrumpleCommand {
	private static final SimpleCommandExceptionType NO_CAR = new SimpleCommandExceptionType(Component.translatable("commands.crumplezone.no_car"));
	private static final SimpleCommandExceptionType NO_MODEL = new SimpleCommandExceptionType(Component.translatable("commands.crumplezone.no_model"));

	private CrumpleCommand() {
	}

	public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
		var model = Commands.argument("model", StringArgumentType.word())
				.suggests((c, b) -> SharedSuggestionProvider.suggest(CarSpecs.all().stream().map(s -> s.id), b));
		var crashModel = Commands.argument("model", StringArgumentType.word())
				.suggests((c, b) -> SharedSuggestionProvider.suggest(CarSpecs.all().stream().map(s -> s.id), b));
		dispatcher.register(Commands.literal("crumplezone").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
				.then(Commands.literal("spawn").then(model.executes(CrumpleCommand::spawn)))
				.then(Commands.literal("crashtest").then(crashModel.then(Commands.argument("kmh", IntegerArgumentType.integer(1, 400)).executes(CrumpleCommand::crashTest))))
				.then(Commands.literal("launch").then(Commands.argument("kmh", IntegerArgumentType.integer(-400, 400)).executes(CrumpleCommand::launch)))
				.then(Commands.literal("timescale").then(Commands.argument("scale", DoubleArgumentType.doubleArg(0.01, 1)).executes(CrumpleCommand::timeScale)))
				.then(Commands.literal("repair").executes(CrumpleCommand::repair))
				.then(Commands.literal("clear").executes(CrumpleCommand::clear))
				.then(Commands.literal("stats").executes(CrumpleCommand::stats)));
	}

	private static CarSpec model(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		CarSpec spec = CarSpecs.byId(StringArgumentType.getString(c, "model"));

		if (spec == null) {
			throw NO_MODEL.create();
		}

		return spec;
	}

	/** The car being ridden, or else the nearest one. */
	private static CarEntity target(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		CommandSourceStack source = c.getSource();

		if (source.getEntity() != null && source.getEntity().getVehicle() instanceof CarEntity car) {
			return car;
		}

		return CarManager.of(source.getLevel()).cars().stream().filter(car -> car.distanceToSqr(source.getPosition()) < 64 * 64)
				.min(Comparator.comparingDouble(car -> car.distanceToSqr(source.getPosition()))).orElseThrow(NO_CAR::create);
	}

	private static int spawn(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		CarSpec spec = model(c);
		float yaw = c.getSource().getRotation().y;
		double r = Math.toRadians(yaw);
		Vec3 at = c.getSource().getPosition().add(-Math.sin(r) * 4, 0, Math.cos(r) * 4);
		CarItem.spawn(c.getSource().getLevel(), spec, at, yaw);
		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.spawned", Component.translatable("item.crumplezone." + spec.id)), true);
		return 1;
	}

	/** Fires a driverless car the way the caller is looking. */
	private static int crashTest(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		CarSpec spec = model(c);
		int kmh = IntegerArgumentType.getInteger(c, "kmh");
		float yaw = c.getSource().getRotation().y;
		double r = Math.toRadians(yaw);
		// Two metres to the side, so that the caller has a good view rather than a good hit.
		Vec3 at = c.getSource().getPosition().add(-Math.sin(r) * 3 - Math.cos(r) * 2.6, 0, Math.cos(r) * 3 - Math.sin(r) * 2.6);
		CarEntity car = CarItem.spawn(c.getSource().getLevel(), spec, at, yaw);
		car.launch(kmh / 3.6);
		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.launched", kmh), true);
		return 1;
	}

	private static int launch(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		int kmh = IntegerArgumentType.getInteger(c, "kmh");
		target(c).launch(kmh / 3.6);
		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.launched", kmh), true);
		return 1;
	}

	private static int timeScale(CommandContext<CommandSourceStack> c) {
		CarManager.setTimeScale(c.getSource().getServer(), DoubleArgumentType.getDouble(c, "scale"));
		return 1;
	}

	private static int repair(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		target(c).repair();
		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.repaired"), true);
		return 1;
	}

	private static int clear(CommandContext<CommandSourceStack> c) {
		List<CarEntity> cars = CarManager.of(c.getSource().getLevel()).cars();

		for (CarEntity car : cars) {
			car.ejectPassengers();
			car.discard();
		}

		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.cleared", cars.size()), true);
		return cars.size();
	}

	private static int stats(CommandContext<CommandSourceStack> c) {
		CarManager m = CarManager.of(c.getSource().getLevel());
		long awake = m.cars().stream().filter(car -> !car.sim.asleep()).count();
		c.getSource().sendSuccess(() -> Component.translatable("commands.crumplezone.stats", m.cars().size(), awake, String.format("%.2f", m.cost())), false);
		return (int) awake;
	}
}
