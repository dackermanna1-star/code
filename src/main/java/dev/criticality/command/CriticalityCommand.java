package dev.criticality.command;

import com.mojang.brigadier.arguments.FloatArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import dev.criticality.block.DeviceSettings;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.config.GameplayConfig;
import dev.criticality.detonation.Detonation;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.detonation.DetonationManager;
import dev.criticality.entity.NuclearDeviceEntity;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModRegistries;
import java.util.List;
import java.util.Locale;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.ResourceArgument;
import net.minecraft.commands.arguments.coordinates.Vec3Argument;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/** {@code /criticality}, operators only. */
public final class CriticalityCommand {
	private static final SimpleCommandExceptionType FAILED = new SimpleCommandExceptionType(Component.translatable("commands.criticality.failed"));
	private static final float DEFAULT_DROP_HEIGHT = 140.0F;

	private CriticalityCommand() {
	}

	public static void init() {
		CommandRegistrationCallback.EVENT.register((dispatcher, context, environment) -> dispatcher.register(root(context)));
	}

	private static LiteralArgumentBuilder<CommandSourceStack> root(CommandBuildContext context) {
		return Commands.literal("criticality")
				.requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
				.then(Commands.literal("detonate").then(Commands.argument("device", ResourceArgument.resource(context, ModRegistries.DEVICE))
						.executes(c -> detonate(c, c.getSource().getPosition(), 1.0F, -1.0F))
						.then(Commands.argument("pos", Vec3Argument.vec3())
								.executes(c -> detonate(c, Vec3Argument.getVec3(c, "pos"), 1.0F, -1.0F))
								.then(Commands.argument("scale", FloatArgumentType.floatArg(DeviceSettings.MIN_SCALE, DeviceSettings.MAX_SCALE))
										.executes(c -> detonate(c, Vec3Argument.getVec3(c, "pos"), FloatArgumentType.getFloat(c, "scale"), -1.0F))
										.then(Commands.argument("burst_height", FloatArgumentType.floatArg(0.0F, 512.0F))
												.executes(c -> detonate(c, Vec3Argument.getVec3(c, "pos"), FloatArgumentType.getFloat(c, "scale"),
														FloatArgumentType.getFloat(c, "burst_height"))))))))
				.then(Commands.literal("drop").then(Commands.argument("device", ResourceArgument.resource(context, ModRegistries.DEVICE))
						.executes(c -> drop(c, c.getSource().getPosition(), DEFAULT_DROP_HEIGHT))
						.then(Commands.argument("pos", Vec3Argument.vec3())
								.executes(c -> drop(c, Vec3Argument.getVec3(c, "pos"), DEFAULT_DROP_HEIGHT))
								.then(Commands.argument("altitude", FloatArgumentType.floatArg(10.0F, 1000.0F))
										.executes(c -> drop(c, Vec3Argument.getVec3(c, "pos"), FloatArgumentType.getFloat(c, "altitude")))))))
				.then(Commands.literal("stop").executes(CriticalityCommand::stop))
				.then(Commands.literal("status").executes(CriticalityCommand::status))
				.then(Commands.literal("reload").executes(CriticalityCommand::reload));
	}

	private static Holder.Reference<DetonationProfile> device(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
		return ResourceArgument.getResource(context, "device", ModRegistries.DEVICE);
	}

	/** @param burstHeight height above {@code pos}, or negative to detonate exactly at {@code pos} */
	private static int detonate(CommandContext<CommandSourceStack> context, Vec3 pos, float scale, float burstHeight) throws CommandSyntaxException {
		Holder.Reference<DetonationProfile> device = device(context);
		CommandSourceStack source = context.getSource();
		Vec3 burst = burstHeight < 0.0F ? pos : pos.add(0.0, burstHeight, 0.0);
		LivingEntity owner = source.getEntity() instanceof LivingEntity living ? living : null;
		Detonation detonation = DetonationManager.of(source.getLevel()).detonate(source.getLevel(), device.key(), burst, scale, owner);
		if (detonation == null) {
			throw FAILED.create();
		}
		source.sendSuccess(() -> Component.translatable("commands.criticality.detonate", device.value().name(),
				Math.round(burst.x), Math.round(burst.y), Math.round(burst.z)), true);
		return 1;
	}

	private static int drop(CommandContext<CommandSourceStack> context, Vec3 pos, float altitude) throws CommandSyntaxException {
		Holder.Reference<DetonationProfile> device = device(context);
		CommandSourceStack source = context.getSource();
		ServerLevel level = source.getLevel();
		int ground = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(pos).getX(), BlockPos.containing(pos).getZ());
		Vec3 from = new Vec3(pos.x, ground + altitude, pos.z);
		LivingEntity owner = source.getEntity() instanceof LivingEntity living ? living : null;
		float burstHeight = device.value().resolve(1.0F).burstHeight();
		level.addFreshEntity(NuclearDeviceEntity.dropped(level, from, casing(device.key()).defaultBlockState(), DeviceSettings.of(device.key()), burstHeight, owner));
		source.sendSuccess(() -> Component.translatable("commands.criticality.drop", device.value().name(), Math.round(altitude)), true);
		return 1;
	}

	/** The block that looks like the device; data pack devices use the experimental casing. */
	private static NuclearDeviceBlock casing(ResourceKey<DetonationProfile> key) {
		return ModBlocks.DEVICES.stream().filter(b -> b != ModBlocks.EXPERIMENTAL && b.defaultProfile().equals(key)).findFirst().orElse(ModBlocks.EXPERIMENTAL);
	}

	private static int stop(CommandContext<CommandSourceStack> context) {
		int count = DetonationManager.of(context.getSource().getLevel()).stop(context.getSource().getLevel());
		context.getSource().sendSuccess(() -> Component.translatable("commands.criticality.stop", count), true);
		return count;
	}

	private static int status(CommandContext<CommandSourceStack> context) {
		CommandSourceStack source = context.getSource();
		List<Detonation> active = DetonationManager.of(source.getLevel()).active();
		if (active.isEmpty()) {
			source.sendSuccess(() -> Component.translatable("commands.criticality.status.none"), false);
		}
		for (Detonation detonation : active) {
			DetonationInfo info = detonation.info();
			long age = (source.getLevel().getGameTime() - info.startTick()) / 20;
			source.sendSuccess(() -> Component.translatable("commands.criticality.status.entry", info.profile().identifier().toString(),
					Math.round(info.groundZero().x), Math.round(info.groundZero().z), age, detonation.describeProgress(),
					String.format(Locale.ROOT, "%.1f", detonation.averageMillis()), String.format(Locale.ROOT, "%.1f", detonation.worstMillis())), false);
		}
		return active.size();
	}

	private static int reload(CommandContext<CommandSourceStack> context) {
		GameplayConfig.load();
		context.getSource().sendSuccess(() -> Component.translatable("commands.criticality.reload"), true);
		return 1;
	}
}
