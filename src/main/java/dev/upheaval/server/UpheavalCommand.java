package dev.upheaval.server;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.FloatArgumentType;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.world.Materials;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.commands.arguments.coordinates.Vec3Argument;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

public final class UpheavalCommand {
    private UpheavalCommand() {
    }

    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("upheaval")
            .requires(Commands.hasPermission(Commands.LEVEL_GAMEMASTERS))
            .then(Commands.literal("blast")
                .then(Commands.argument("power", FloatArgumentType.floatArg(0.5f, 60f))
                    .executes(c -> blast(c, c.getSource().getPosition()))
                    .then(Commands.argument("position", Vec3Argument.vec3())
                        .executes(c -> blast(c, Vec3Argument.getVec3(c, "position"))))))
            .then(Commands.literal("collapse")
                .then(Commands.argument("radius", IntegerArgumentType.integer(1, 12))
                    .executes(c -> collapse(c, BlockPos.containing(c.getSource().getPosition())))
                    .then(Commands.argument("position", BlockPosArgument.blockPos())
                        .executes(c -> collapse(c, BlockPosArgument.getLoadedBlockPos(c, "position"))))))
            .then(Commands.literal("status").executes(UpheavalCommand::status))
            .then(Commands.literal("clear").executes(c -> {
                DestructionManager.of(c.getSource().getLevel()).clearPending();
                c.getSource().sendSuccess(() -> Component.translatable("commands.upheaval.clear"), true);
                return 1;
            }))
            .then(Commands.literal("reload").executes(c -> {
                UpheavalConfig.load();
                Materials.invalidate();
                c.getSource().sendSuccess(() -> Component.translatable("commands.upheaval.reload"), true);
                return 1;
            })));
    }

    private static int blast(CommandContext<CommandSourceStack> c, Vec3 at) {
        float power = FloatArgumentType.getFloat(c, "power");
        c.getSource().getLevel().explode(null, at.x, at.y, at.z, power, Level.ExplosionInteraction.TNT);
        c.getSource().sendSuccess(() -> Component.translatable("commands.upheaval.blast", power), true);
        return 1;
    }

    private static int collapse(CommandContext<CommandSourceStack> c, BlockPos at) throws CommandSyntaxException {
        int n = DestructionManager.of(c.getSource().getLevel()).fracture(at, IntegerArgumentType.getInteger(c, "radius"));
        c.getSource().sendSuccess(() -> Component.translatable("commands.upheaval.collapse", n), true);
        return n;
    }

    private static int status(CommandContext<CommandSourceStack> c) {
        DestructionManager.Status s = DestructionManager.of(c.getSource().getLevel()).status();
        c.getSource().sendSuccess(() -> Component.translatable("commands.upheaval.status", s.chunks(), s.analyses(), s.releases(), s.edits(),
            String.format(java.util.Locale.ROOT, "%.2f", s.lastTickMs())), false);
        return s.chunks();
    }
}
