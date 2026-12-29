package dev.upheaval.gametest;

import dev.upheaval.Upheaval;
import dev.upheaval.client.Simulation;
import dev.upheaval.client.config.SettingsScreen;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.server.DestructionManager;
import java.util.List;
import java.util.Locale;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Plays out destruction in the real client and takes pictures of it. Doubles as a smoke test for all rendering code. */
public final class Scenes implements FabricClientGameTest {
    private static final int GROUND = -60;

    @Override
    public void runTest(ClientGameTestContext context) {
        List<String> chosen = List.of(System.getProperty("upheaval.scenes", "blast,house,cliff,cave,storm,settings").split(","));
        // A software renderer is always below the target frame rate; without this every scene would show the lowest quality.
        UpheavalConfig.client().adaptiveQuality = false;
        context.runOnClient(mc -> {
            mc.options.hideGui = true;
            mc.options.fov().set(70);
            // The blur behind menus is most of the frame time on a software renderer.
            mc.options.menuBackgroundBlurriness().set(0);
        });
        if (chosen.contains("settings")) {
            this.settings(context);
        }
        if (chosen.contains("remote")) {
            this.remote(context);
            return;
        }
        try (TestSingleplayerContext game = context.worldBuilder().create()) {
            game.getServer().runCommand("gamerule minecraft:advance_time false");
            game.getServer().runCommand("time set 2500");
            game.getServer().runCommand("gamemode spectator @a");
            if (chosen.contains("blast")) {
                this.blast(context, game);
            }
            if (chosen.contains("house")) {
                this.house(context, game);
            }
            if (chosen.contains("cliff")) {
                this.cliff(context, game);
            }
            if (chosen.contains("cave")) {
                this.cave(context, game);
            }
            if (chosen.contains("storm")) {
                this.storm(context, game);
            }
            if (chosen.contains("bench")) {
                this.bench(context, game);
            }
        }
    }

    private void settings(ClientGameTestContext context) {
        context.setScreen(() -> new SettingsScreen(null));
        context.waitTicks(5);
        shot(context, "settings");
        context.setScreen(() -> null);
        context.waitTicks(2);
    }

    /**
     * Joins a server that is already running, for example one without this mod, and watches what happens there.
     * Needs {@code -Dupheaval.server=host:port -Dfabric.client.gametest.disableNetworkSynchronizer=true}.
     */
    private void remote(ClientGameTestContext context) {
        String address = System.getProperty("upheaval.server", "localhost:25565");
        context.runOnClient(mc -> ConnectScreen.startConnecting(new TitleScreen(), mc, ServerAddress.parseString(address),
            new ServerData("test", address, ServerData.Type.OTHER), false, null));
        for (int i = 0; i < 60; i++) {
            context.waitTicks(20);
            String stats = context.computeOnClient(mc -> mc.level == null || Simulation.get() == null ? "not connected, screen " + mc.screen : Simulation.get().describe());
            Upheaval.LOGGER.info("[scene remote {}] {}", i, stats);
            if (stats.startsWith("fragments")) {
                shot(context, String.format(Locale.ROOT, "remote_%02d", i));
            }
        }
        context.runOnClient(mc -> mc.disconnectWithSavingScreen());
        context.waitTicks(20);
    }

    /** A charge on open ground with grass, flowers and trees. */
    private void blast(ClientGameTestContext context, TestSingleplayerContext game) {
        prepare(game, 0, 0);
        game.getServer().runOnServer(server -> {
            ServerLevel w = server.overworld();
            for (BlockPos p : BlockPos.betweenClosed(-30, GROUND - 3, -30, 30, GROUND - 1, 30)) {
                w.setBlock(p, (p.getY() == GROUND - 1 ? Blocks.GRASS_BLOCK : Blocks.DIRT).defaultBlockState(), Block.UPDATE_CLIENTS);
            }
            for (BlockPos p : BlockPos.betweenClosed(-28, GROUND, -28, 28, GROUND, 28)) {
                int h = Math.floorMod(p.getX() * 7919 + p.getZ() * 104729 ^ p.getX() * p.getZ() * 31, 10);
                if (h < 5) {
                    w.setBlock(p, (h == 0 ? Blocks.POPPY : Blocks.SHORT_GRASS).defaultBlockState(), Block.UPDATE_CLIENTS);
                }
            }
            tree(w, 7, -5, 5);
            tree(w, -8, -9, 6);
            tree(w, 2, -13, 5);
        });
        this.camera(context, game, 9, GROUND + 3.2, 11, 141, 8);
        game.getServer().runCommand("upheaval blast 4 0 " + (GROUND + 0.6) + " 0");
        this.film(context, "blast", 1, 2, 4, 8, 14, 24, 40, 80, 160);
    }

    /** A small brick building with a timber roof loses two of its corners. */
    private void house(ClientGameTestContext context, TestSingleplayerContext game) {
        int x0 = 100;
        prepare(game, x0, 0);
        game.getServer().runCommand("tp @a 100 " + (GROUND + 8) + " 20 180 20");
        settle(context);
        game.getServer().runOnServer(server -> {
            ServerLevel w = server.overworld();
            for (int x = -6; x <= 6; x++) {
                for (int z = -5; z <= 5; z++) {
                    boolean wall = Math.abs(x) == 6 || Math.abs(z) == 5;
                    for (int y = 0; y < 11; y++) {
                        BlockPos p = new BlockPos(x0 + x, GROUND + y, z);
                        BlockState s = null;
                        if (wall && y < 10) {
                            boolean window = (y % 5 == 2 || y % 5 == 3) && Math.floorMod(x + z, 4) == 1 && !(Math.abs(x) == 6 && Math.abs(z) == 5);
                            s = (window ? Blocks.GLASS : y < 5 ? Blocks.STONE_BRICKS : Blocks.BRICKS).defaultBlockState();
                        } else if (y == 5) {
                            s = Blocks.OAK_PLANKS.defaultBlockState();
                        } else if (y == 10) {
                            s = Blocks.SPRUCE_PLANKS.defaultBlockState();
                        }
                        if (s != null) {
                            w.setBlock(p, s, Block.UPDATE_CLIENTS);
                        }
                    }
                }
            }
        });
        this.camera(context, game, x0 + 15, GROUND + 6, 15, 135, 6);
        game.getServer().runCommand("upheaval blast 6 " + (x0 + 4) + " " + (GROUND + 1.5) + " 3");
        context.waitTicks(4);
        game.getServer().runCommand("upheaval blast 6 " + (x0 - 4) + " " + (GROUND + 1.5) + " 3");
        this.film(context, "house", 2, 10, 20, 30, 45, 60, 90, 140, 240);
    }

    /** A rock face breaks loose and comes down a slope. */
    private void cliff(ClientGameTestContext context, TestSingleplayerContext game) {
        int x0 = 220;
        prepare(game, x0, 0);
        game.getServer().runCommand("tp @a 220 " + (GROUND + 12) + " 30 180 10");
        settle(context);
        game.getServer().runOnServer(server -> {
            ServerLevel w = server.overworld();
            for (int x = -26; x <= 26; x++) {
                for (int z = -26; z <= 16; z++) {
                    double n = Math.sin(x * 0.31) * 1.3 + Math.sin(x * 0.11 + z * 0.23) * 1.7 + Math.sin(z * 0.41 + 2) * 0.8;
                    double slope = Mth.clamp((2 - z) * 0.55, 0, 6);
                    double face = z < -8 + n * 0.8 ? 17 + n : 0;
                    int h = (int) Math.round(slope + face + n * 0.4);
                    for (int y = 0; y < h; y++) {
                        BlockState s = y == h - 1 && face > 0 ? Blocks.GRASS_BLOCK.defaultBlockState()
                            : y >= h - 3 && face > 0 ? Blocks.DIRT.defaultBlockState()
                            : (Math.floorMod(x * 31 + y * 17 + z * 7, 23) == 0 ? Blocks.ANDESITE : Blocks.STONE).defaultBlockState();
                        w.setBlock(new BlockPos(x0 + x, GROUND + y, z), s, Block.UPDATE_CLIENTS);
                    }
                }
            }
        });
        this.camera(context, game, x0 + 17, GROUND + 9, 17, 137, 3);
        game.getServer().runCommand("upheaval collapse 5 " + x0 + " " + (GROUND + 17) + " -9");
        this.film(context, "cliff", 8, 16, 26, 36, 50, 70, 100, 160, 260);
    }

    /** What it is like to stand next to a blast in a tunnel. */
    private void cave(ClientGameTestContext context, TestSingleplayerContext game) {
        int x0 = 320;
        prepare(game, x0, 0);
        game.getServer().runCommand("tp @a 320 " + (GROUND + 2) + " 0 180 0");
        settle(context);
        game.getServer().runOnServer(server -> {
            ServerLevel w = server.overworld();
            for (BlockPos p : BlockPos.betweenClosed(x0 - 9, GROUND - 2, -28, x0 + 9, GROUND + 9, 10)) {
                double d = Math.hypot(p.getX() - x0 + Math.sin(p.getZ() * 0.4) * 1.2, (p.getY() - GROUND - 1.5) * 1.2);
                w.setBlock(p, (d < 4.2 && p.getY() >= GROUND ? Blocks.AIR : Blocks.STONE).defaultBlockState(), Block.UPDATE_CLIENTS);
            }
            for (int z = -24; z <= 6; z += 6) {
                w.setBlock(new BlockPos(x0 + 3, GROUND, z), Blocks.LANTERN.defaultBlockState(), Block.UPDATE_CLIENTS);
            }
        });
        this.camera(context, game, x0, GROUND + 1.7, 6, 180, 2);
        game.getServer().runCommand("upheaval blast 4 " + x0 + " " + (GROUND + 1) + " -9");
        this.film(context, "cave", 2, 10, 30, 60, 120, 220);
    }

    /** The same kind of blast at night in the rain, next to a lamp post: light, weather and sand. */
    private void storm(ClientGameTestContext context, TestSingleplayerContext game) {
        int x0 = 520;
        prepare(game, x0, 0);
        game.getServer().runCommand("tp @a 520 " + (GROUND + 12) + " 30 180 10");
        game.getServer().runCommand("time set 17500");
        game.getServer().runCommand("weather rain");
        settle(context);
        game.getServer().runOnServer(server -> {
            ServerLevel w = server.overworld();
            for (BlockPos p : BlockPos.betweenClosed(x0 - 20, GROUND - 3, -20, x0 + 20, GROUND - 1, 20)) {
                w.setBlock(p, (p.getX() < x0 ? Blocks.SAND : Blocks.GRAVEL).defaultBlockState(), Block.UPDATE_CLIENTS);
            }
            for (int side = -1; side <= 1; side += 2) {
                BlockPos post = new BlockPos(x0 + side * 7, GROUND, 2);
                w.setBlock(post, Blocks.OAK_FENCE.defaultBlockState(), Block.UPDATE_CLIENTS);
                w.setBlock(post.above(), Blocks.OAK_FENCE.defaultBlockState(), Block.UPDATE_CLIENTS);
                w.setBlock(post.above(2), Blocks.GLOWSTONE.defaultBlockState(), Block.UPDATE_CLIENTS);
            }
        });
        this.camera(context, game, x0 + 2, GROUND + 3.2, 13, 172, 6);
        // Rain fades in.
        context.waitTicks(60);
        game.getServer().runCommand("upheaval blast 4 " + x0 + " " + (GROUND + 0.5) + " 0");
        this.film(context, "storm", 2, 6, 14, 30, 60, 120);
        game.getServer().runCommand("weather clear");
        game.getServer().runCommand("time set 2500");
    }

    /** Keeps every object budget full for a while. Meant for measuring, so it takes no pictures. */
    private void bench(ClientGameTestContext context, TestSingleplayerContext game) {
        int x0 = 420;
        prepare(game, x0, 0);
        game.getServer().runCommand("tp @a 420 " + (GROUND + 12) + " 30 180 10");
        settle(context);
        game.getServer().runOnServer(server -> {
            for (BlockPos p : BlockPos.betweenClosed(x0 - 24, GROUND, -30, x0 + 24, GROUND + 14, -4)) {
                Block b = p.getY() > GROUND + 11 ? Blocks.DIRT : p.getX() < x0 ? Blocks.STONE : p.getY() % 4 == 0 ? Blocks.OAK_PLANKS : Blocks.BRICKS;
                server.overworld().setBlock(p, b.defaultBlockState(), Block.UPDATE_CLIENTS);
            }
        });
        this.camera(context, game, x0, GROUND + 10, 22, 180, 10);
        for (int round = 0; round < 24; round++) {
            int x = x0 - 18 + round * 13 % 37;
            game.getServer().runCommand("upheaval blast 5 " + x + " " + (GROUND + 4 + round % 3 * 3) + " " + (-5 - round / 6 * 3));
            context.waitTicks(50);
            String stats = context.computeOnClient(mc -> Simulation.get() == null ? "none" : Simulation.get().describe());
            float server = game.getServer().computeOnServer(s -> DestructionManager.of(s.overworld()).status().lastTickMs());
            Upheaval.LOGGER.info("[scene bench {}] {} server {} ms", round, stats, server);
        }
    }

    private static void tree(ServerLevel w, int x, int z, int h) {
        BlockState leaves = Blocks.OAK_LEAVES.defaultBlockState().setValue(LeavesBlock.DISTANCE, 1);
        for (BlockPos p : BlockPos.betweenClosed(x - 2, GROUND + h - 2, z - 2, x + 2, GROUND + h + 1, z + 2)) {
            int dx = Math.abs(p.getX() - x);
            int dz = Math.abs(p.getZ() - z);
            if (dx + dz < (p.getY() >= GROUND + h ? 2 : 4)) {
                w.setBlock(p, leaves, Block.UPDATE_CLIENTS);
            }
        }
        for (int y = 0; y < h; y++) {
            w.setBlock(new BlockPos(x, GROUND + y, z), Blocks.OAK_LOG.defaultBlockState(), Block.UPDATE_CLIENTS);
        }
    }

    private void camera(ClientGameTestContext context, TestSingleplayerContext game, double x, double eyeY, double z, float yaw, float pitch) {
        game.getServer().runCommand(String.format(Locale.ROOT, "tp @a %.2f %.2f %.2f %.1f %.1f", x, eyeY - 1.62, z, yaw, pitch));
        settle(context);
    }

    /**
     * Generates the surroundings of a scene up front. The test framework keeps client and server in lockstep, which leaves
     * the server hardly any time to do it in the background.
     */
    private static void prepare(TestSingleplayerContext game, int x, int z) {
        game.getServer().runOnServer(server -> {
            for (int cx = -7; cx <= 7; cx++) {
                for (int cz = -7; cz <= 7; cz++) {
                    server.overworld().getChunk((x >> 4) + cx, (z >> 4) + cz);
                }
            }
        });
    }

    /** Waits until the surroundings have arrived and their meshes are built, or it is clear that they will not be. */
    private static void settle(ClientGameTestContext context) {
        int missing = 0;
        for (int i = 0; i < 25; i++) {
            context.waitTicks(4);
            missing = context.computeOnClient(mc -> {
                int n = mc.levelRenderer.hasRenderedAllSections() ? 0 : 1;
                for (int cx = -4; cx <= 4; cx++) {
                    for (int cz = -4; cz <= 4; cz++) {
                        n += mc.level.hasChunk(mc.player.chunkPosition().x + cx, mc.player.chunkPosition().z + cz) ? 0 : 1;
                    }
                }
                return n;
            });
            if (missing == 0 && i > 4) {
                return;
            }
        }
        Upheaval.LOGGER.warn("[scene] filming although {} chunks are missing", missing);
    }

    private void film(ClientGameTestContext context, String name, int... at) {
        int tick = 0;
        for (int t : at) {
            context.waitTicks(t - tick);
            tick = t;
            shot(context, String.format(Locale.ROOT, "%s_%03d", name, t));
            String stats = context.computeOnClient(mc -> Simulation.get() == null ? "none" : Simulation.get().describe());
            Upheaval.LOGGER.info("[scene {} t={}] {}", name, t, stats);
        }
    }

    private static void shot(ClientGameTestContext context, String name) {
        context.takeScreenshot(TestScreenshotOptions.of(name).disableCounterPrefix());
    }
}
