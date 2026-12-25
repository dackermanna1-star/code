package dev.crumplezone.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.DoubleArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import dev.crumplezone.block.RoadBlocks;
import dev.crumplezone.vehicle.VehicleCatalog;
import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.VehiclePhysics;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.List;

/** /crumplezone: test-track tools. */
public final class CrumpleCommand {
	private static final SimpleCommandExceptionType NO_CAR = new SimpleCommandExceptionType(Component.translatable("command.crumplezone.no_car"));
	private static final SimpleCommandExceptionType NO_MODEL = new SimpleCommandExceptionType(Component.translatable("command.crumplezone.no_model"));

	private CrumpleCommand() {
	}

	public static void register(CommandDispatcher<CommandSourceStack> d) {
		d.register(Commands.literal("crumplezone").requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
				.then(Commands.literal("spawn").then(Commands.argument("model", StringArgumentType.word())
						.suggests((c, b) -> SharedSuggestionProvider.suggest(VehicleCatalog.all().stream().map(m -> m.spec().id), b))
						.executes(c -> spawn(c, 0))
						.then(Commands.argument("speed", DoubleArgumentType.doubleArg(-300, 300)).executes(c -> spawn(c, DoubleArgumentType.getDouble(c, "speed"))))))
				.then(Commands.literal("launch").then(Commands.argument("speed", DoubleArgumentType.doubleArg(-400, 400)).executes(CrumpleCommand::launch)))
				.then(Commands.literal("repair").executes(CrumpleCommand::repair))
				.then(Commands.literal("explode").executes(c -> {
					CarEntity car = nearest(c);
					car.explode(c.getSource().getLevel());
					return 1;
				}))
				.then(Commands.literal("clear").then(Commands.literal("debris").executes(c -> clear(c, true))).then(Commands.literal("all").executes(c -> clear(c, false))))
				.then(Commands.literal("slowmo").then(Commands.argument("scale", DoubleArgumentType.doubleArg(0.02, 1)).executes(c -> {
					double s = DoubleArgumentType.getDouble(c, "scale");
					VehiclePhysics.setTimeScale(s);
					c.getSource().sendSuccess(() -> Component.translatable("command.crumplezone.slowmo", s), true);
					return 1;
				})))
				.then(Commands.literal("track").executes(CrumpleCommand::track))
				.then(Commands.literal("stats").executes(CrumpleCommand::stats)));
	}

	private static List<CarEntity> cars(ServerLevel level) {
		List<CarEntity> out = new ArrayList<>();
		for (Entity e : level.getAllEntities()) {
			if (e instanceof CarEntity c && c.body != null) {
				out.add(c);
			}
		}
		return out;
	}

	private static CarEntity nearest(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		CommandSourceStack s = c.getSource();
		if (s.getEntity() != null && s.getEntity().getVehicle() instanceof CarEntity car && car.body != null) {
			return car;
		}
		CarEntity best = null;
		double bd = 64 * 64;
		for (CarEntity car : cars(s.getLevel())) {
			double d = car.position().distanceToSqr(s.getPosition());
			if (!car.isDebris() && d < bd) {
				bd = d;
				best = car;
			}
		}
		if (best == null) {
			throw NO_CAR.create();
		}
		return best;
	}

	private static void push(CarEntity car, double kmh) {
		double v = kmh / 3.6;
		double[] p = car.pose();
		car.body.addVelocity(p[9] * v, p[10] * v, p[11] * v);
		for (var w : car.body.wheels) {
			w.spin += v / w.mount.radius;
		}
	}

	private static int spawn(CommandContext<CommandSourceStack> c, double speed) throws CommandSyntaxException {
		String id = StringArgumentType.getString(c, "model");
		if (!VehicleCatalog.has(id)) {
			throw NO_MODEL.create();
		}
		CommandSourceStack s = c.getSource();
		Vec3 at = s.getPosition();
		CarEntity car = CarEntity.create(s.getLevel(), id, -1, at.x, at.y + 0.05, at.z, s.getRotation().y);
		if (speed != 0) {
			push(car, speed);
			car.body.controls.handbrake = false;
		}
		s.getLevel().addFreshEntity(car);
		s.sendSuccess(() -> Component.translatable("command.crumplezone.spawned", VehicleCatalog.get(id).spec().name), true);
		return 1;
	}

	private static int launch(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		push(nearest(c), DoubleArgumentType.getDouble(c, "speed"));
		return 1;
	}

	private static int repair(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
		nearest(c).repair();
		return 1;
	}

	private static int clear(CommandContext<CommandSourceStack> c, boolean debris) {
		int n = 0;
		for (CarEntity car : cars(c.getSource().getLevel())) {
			if (!debris || car.isDebris()) {
				car.discard();
				n++;
			}
		}
		int count = n;
		c.getSource().sendSuccess(() -> Component.translatable("command.crumplezone.cleared", count), true);
		return n;
	}

	private static int stats(CommandContext<CommandSourceStack> c) {
		int awake = 0;
		int total = 0;
		int loose = 0;
		for (CarEntity car : cars(c.getSource().getLevel())) {
			total++;
			awake += car.body.asleep ? 0 : 1;
			loose += car.isDebris() ? 1 : 0;
		}
		int a = awake;
		int t = total;
		int l = loose;
		String ms = String.format(java.util.Locale.ROOT, "%.2f", VehiclePhysics.of(c.getSource().getLevel()).cost());
		c.getSource().sendSuccess(() -> Component.translatable("command.crumplezone.stats", t, l, a, ms), false);
		return a;
	}

	/** Lays out a small proving ground in front of whoever asks: straight, slalom, jump, windows and a very solid wall. */
	private static int track(CommandContext<CommandSourceStack> c) {
		CommandSourceStack s = c.getSource();
		ServerLevel level = s.getLevel();
		Direction f = Direction.fromYRot(s.getRotation().y);
		Direction r = f.getClockWise();
		BlockPos o = BlockPos.containing(s.getPosition()).below();
		BlockState road = RoadBlocks.ASPHALT.defaultBlockState();
		BlockState line = RoadBlocks.ASPHALT_LINE.defaultBlockState().setValue(HorizontalDirectionalBlock.FACING, f);
		BlockState barrier = RoadBlocks.BARRIER.defaultBlockState().setValue(HorizontalDirectionalBlock.FACING, r);
		int width = 9;
		int length = 120;
		for (int z = -8; z < length; z++) {
			for (int x = -width; x <= width; x++) {
				BlockPos p = o.relative(f, z).relative(r, x);
				for (int y = 1; y < 12; y++) {
					set(level, p.above(y), Blocks.AIR.defaultBlockState());
				}
				set(level, p.below(), Blocks.STONE.defaultBlockState());
				set(level, p, x == 0 && Math.floorMod(z, 6) < 3 ? line : road);
				if (Math.abs(x) == width) {
					set(level, p.above(), barrier);
				}
			}
		}
		// Slalom on the left lane.
		for (int i = 0; i < 6; i++) {
			set(level, o.relative(f, 14 + i * 7).relative(r, i % 2 == 0 ? -4 : -5).above(), RoadBlocks.CONE.defaultBlockState());
		}
		// Jump on the right lane: slabs and full blocks make a smooth ramp.
		BlockState slab = RoadBlocks.ASPHALT_SLAB.defaultBlockState();
		for (int x = 2; x <= 7; x++) {
			for (int k = 0; k < 8; k++) {
				BlockPos p = o.relative(f, 30 + k).relative(r, x);
				for (int y = 1; y <= k / 2; y++) {
					set(level, p.above(y), road);
				}
				if (k % 2 == 0) {
					set(level, p.above(k / 2 + 1), slab);
				} else {
					set(level, p.above(k / 2 + 1), road);
				}
			}
			// Something to jump over.
			set(level, o.relative(f, 40).relative(r, x).above(), RoadBlocks.TYRES.defaultBlockState());
		}
		// Panes, planks and bricks, each a little tougher.
		Block[] walls = {Blocks.GLASS, Blocks.OAK_PLANKS, Blocks.BRICKS};
		for (int w = 0; w < walls.length; w++) {
			for (int x = -7; x <= -2; x++) {
				for (int y = 1; y <= 3; y++) {
					set(level, o.relative(f, 66 + w * 12).relative(r, x).above(y), walls[w].defaultBlockState());
				}
			}
		}
		for (int x = -width; x <= width; x++) {
			for (int y = 1; y <= 5; y++) {
				for (int k = 0; k < 2; k++) {
					set(level, o.relative(f, length + k).relative(r, x).above(y), y % 2 == 0 ? Blocks.YELLOW_CONCRETE.defaultBlockState() : Blocks.BLACK_CONCRETE.defaultBlockState());
				}
			}
		}
		s.sendSuccess(() -> Component.translatable("command.crumplezone.track"), true);
		return 1;
	}

	private static void set(ServerLevel level, BlockPos p, BlockState s) {
		if (level.getBlockState(p) != s) {
			level.setBlock(p, s, Block.UPDATE_CLIENTS);
		}
	}
}
