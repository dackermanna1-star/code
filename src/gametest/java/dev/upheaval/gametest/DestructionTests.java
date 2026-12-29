package dev.upheaval.gametest;

import dev.upheaval.api.DestructionCallback;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.registry.RubbleBlock;
import dev.upheaval.server.DestructionManager;
import java.util.function.Predicate;
import net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.entity.ChestBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Runs real explosions and collapses on a real server. */
public final class DestructionTests {
    private static final String ARENA = "upheaval-test:arena";
    private static final int SIZE = 41;
    private static final int HEIGHT = 24;

    static {
        // Gold blocks act as a claimed area.
        DestructionCallback.EVENT.register((level, pos, state) -> !state.is(Blocks.GOLD_BLOCK));
    }

    @GameTest(structure = ARENA, maxTicks = 420)
    public void blastThrowsGroundAndLeavesNoOrphans(GameTestHelper t) {
        ground(t, 6);
        int before = count(t, s -> !s.isAir());
        int moving = DestructionManager.of(t.getLevel()).status().chunks();
        explode(t, 20, 6.5, 20, 4f);
        int thrown = DestructionManager.of(t.getLevel()).status().chunks() - moving;
        t.assertTrue(thrown >= 3, "only " + thrown + " chunks were thrown");
        t.runAtTickTime(400, () -> {
            int after = count(t, s -> !s.isAir() && !(s.getBlock() instanceof RubbleBlock));
            int above = count(t, 6, HEIGHT, s -> !s.isAir());
            t.assertTrue(after < before - 20, "expected a crater, lost only " + (before - after));
            t.assertTrue(above > 0, "nothing came down around the crater");
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 520)
    public void roofComesDownWithoutPillars(GameTestHelper t) {
        ground(t, 2);
        pavilion(t, 20, 20, 5);
        int roof = count(t, 8, 9, s -> s.is(Blocks.STONE_BRICKS));
        for (int k = 0; k < 4; k++) {
            explode(t, 20 + (k % 2 * 2 - 1) * 4, 3.5, 20 + (k / 2 * 2 - 1) * 4, 3.4f);
        }
        t.runAtTickTime(500, () -> {
            int left = count(t, 8, 9, s -> !s.isAir());
            t.assertTrue(left < roof / 8, "roof still has " + left + " of " + roof + " blocks");
            int heap = count(t, 2, 8, s -> !s.isAir() && !s.is(Blocks.GRASS_BLOCK));
            t.assertTrue(heap > 5, "the roof vanished instead of falling");
            t.succeed();
        });
    }

    /** Pieces that land on a wall which then falls itself must not be left in the air. */
    @GameTest(structure = ARENA, maxTicks = 1200)
    public void collapsedHouseLeavesNothingHanging(GameTestHelper t) {
        ground(t, 3);
        for (int x = -6; x <= 6; x++) {
            for (int z = -5; z <= 5; z++) {
                boolean wall = Math.abs(x) == 6 || Math.abs(z) == 5;
                for (int y = 0; y <= 10; y++) {
                    if (wall && y < 10 || y == 5 || y == 10) {
                        Block b = y == 10 ? Blocks.SPRUCE_PLANKS : y == 5 && !wall ? Blocks.OAK_PLANKS : y < 5 ? Blocks.STONE_BRICKS : Blocks.BRICKS;
                        t.setBlock(new BlockPos(20 + x, 3 + y, 20 + z), b);
                    }
                }
            }
        }
        explode(t, 24, 4.5, 23, 6f);
        explode(t, 16, 4.5, 23, 6f);
        t.runAtTickTime(1150, () -> {
            int roof = count(t, 12, 14, s -> s.is(Blocks.SPRUCE_PLANKS));
            t.assertTrue(roof < 115, "the house is still standing, " + roof + " roof blocks left");
            assertNothingHangs(t);
            t.succeed();
        });
    }

    /**
     * Debris comes to rest on a ledge, and the ledge then disappears without any event of its own. Only the check at the end of
     * the collapse can notice.
     */
    @GameTest(structure = ARENA, maxTicks = 900)
    public void debrisDoesNotOutliveItsLedge(GameTestHelper t) {
        ledge(t);
    }

    // The same several times over: collapses that happen at once must not use up each other's budgets.

    @GameTest(structure = ARENA, maxTicks = 900)
    public void debrisDoesNotOutliveItsLedgeInBusyWorld1(GameTestHelper t) {
        ledge(t);
    }

    @GameTest(structure = ARENA, maxTicks = 900)
    public void debrisDoesNotOutliveItsLedgeInBusyWorld2(GameTestHelper t) {
        ledge(t);
    }

    @GameTest(structure = ARENA, maxTicks = 900)
    public void debrisDoesNotOutliveItsLedgeInBusyWorld3(GameTestHelper t) {
        ledge(t);
    }

    private static void ledge(GameTestHelper t) {
        ground(t, 1);
        fill(t, 12, 8, 12, 20, 8, 20, Blocks.OBSIDIAN.defaultBlockState());
        fill(t, 14, 10, 14, 18, 11, 18, Blocks.SPRUCE_LOG.defaultBlockState());
        var manager = DestructionManager.of(t.getLevel());
        manager.fracture(t.absolutePos(new BlockPos(16, 10, 16)), 5);
        boolean[] removed = {false};
        t.onEachTick(() -> {
            // The logs start two blocks above the ledge, so one right on top of it has fallen there this very tick.
            if (!removed[0] && count(t, 9, 9, s -> s.is(Blocks.SPRUCE_LOG)) > 0) {
                for (BlockPos p : BlockPos.betweenClosed(12, 8, 12, 20, 8, 20)) {
                    t.setBlock(p, Blocks.AIR);
                }
                removed[0] = true;
            }
        });
        t.runAtTickTime(850, () -> {
            t.assertTrue(removed[0], "nothing ever landed on the ledge");
            assertNothingHangs(t);
            t.assertTrue(count(t, 1, 6, s -> s.is(Blocks.SPRUCE_LOG)) > 0, "the logs vanished instead of falling");
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 1200)
    public void brokenCliffLeavesNothingHanging(GameTestHelper t) {
        ground(t, 2);
        fill(t, 4, 2, 0, 36, 18, 16, Blocks.STONE.defaultBlockState());
        fill(t, 4, 15, 17, 36, 18, 18, Blocks.STONE.defaultBlockState());
        int fractured = DestructionManager.of(t.getLevel()).fracture(t.absolutePos(new BlockPos(20, 14, 16)), 5);
        t.assertTrue(fractured > 150, "only " + fractured + " blocks came loose");
        t.runAtTickTime(1150, () -> {
            assertNothingHangs(t);
            int heap = count(t, 2, 8, s -> !s.isAir()) - 33 * 17 * 6;
            t.assertTrue(heap > 20, "no heap at the foot of the cliff: " + heap);
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 320)
    public void distantBuildingIsLeftAlone(GameTestHelper t) {
        ground(t, 2);
        pavilion(t, 8, 8, 5);
        int before = count(t, 2, HEIGHT, s -> s.is(Blocks.STONE_BRICKS));
        explode(t, 32, 2.5, 32, 4f);
        t.runAtTickTime(300, () -> {
            int after = count(t, 2, HEIGHT, s -> s.is(Blocks.STONE_BRICKS));
            t.assertTrue(after == before, "building lost " + (before - after) + " blocks");
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 320)
    public void vetoedBlocksSurvive(GameTestHelper t) {
        ground(t, 2);
        fill(t, 18, 2, 18, 22, 4, 22, Blocks.GOLD_BLOCK.defaultBlockState());
        int before = count(t, s -> s.is(Blocks.GOLD_BLOCK));
        explode(t, 20, 5.6, 20, 5f);
        t.runAtTickTime(300, () -> {
            t.assertTrue(count(t, s -> s.is(Blocks.GOLD_BLOCK)) == before, "protected blocks were damaged");
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 420)
    public void cutTreeFallsOver(GameTestHelper t) {
        ground(t, 2);
        BlockState leaves = Blocks.OAK_LEAVES.defaultBlockState().setValue(LeavesBlock.DISTANCE, 1);
        fill(t, 18, 6, 18, 22, 8, 22, leaves);
        fill(t, 20, 2, 20, 20, 7, 20, Blocks.OAK_LOG.defaultBlockState());
        BlockPos cut = t.absolutePos(new BlockPos(20, 2, 20));
        BlockState log = t.getLevel().getBlockState(cut);
        t.getLevel().setBlockAndUpdate(cut, Blocks.AIR.defaultBlockState());
        var player = t.makeMockPlayer(GameType.SURVIVAL);
        player.setPos(Vec3.atCenterOf(cut).add(2, 0, 0));
        PlayerBlockBreakEvents.AFTER.invoker().afterBlockBreak(t.getLevel(), player, cut, log, null);
        t.runAtTickTime(400, () -> {
            for (int y = 4; y <= 7; y++) {
                BlockPos p = t.absolutePos(new BlockPos(20, y, 20));
                t.assertFalse(t.getLevel().getBlockState(p).is(Blocks.OAK_LOG), "trunk is still standing at height " + y);
            }
            int logs = count(t, s -> s.is(Blocks.OAK_LOG)) + items(t, Items.OAK_LOG);
            t.assertTrue(logs >= 2, "the trunk is gone, only " + logs + " logs left");
            t.succeed();
        });
    }

    @GameTest(structure = ARENA, maxTicks = 520)
    public void chestOnFallingRoofKeepsItsContents(GameTestHelper t) {
        ground(t, 2);
        pavilion(t, 20, 20, 5);
        t.setBlock(new BlockPos(20, 9, 20), Blocks.CHEST);
        t.getBlockEntity(new BlockPos(20, 9, 20), ChestBlockEntity.class).setItem(0, new ItemStack(Items.DIAMOND, 17));
        for (int k = 0; k < 4; k++) {
            explode(t, 20 + (k % 2 * 2 - 1) * 4, 3.5, 20 + (k / 2 * 2 - 1) * 4, 3.4f);
        }
        t.runAtTickTime(500, () -> {
            int found = items(t, Items.DIAMOND);
            for (BlockPos p : BlockPos.betweenClosed(t.absolutePos(BlockPos.ZERO), t.absolutePos(new BlockPos(SIZE - 1, HEIGHT - 1, SIZE - 1)))) {
                if (t.getLevel().getBlockEntity(p) instanceof ChestBlockEntity c) {
                    found += c.countItem(Items.DIAMOND);
                }
            }
            t.assertTrue(found == 17, "expected 17 diamonds, found " + found);
            t.succeed();
        });
    }

    /** Runs in its own batch because it changes the global configuration. */
    @GameTest(structure = ARENA, maxTicks = 320, environment = "upheaval-test:alone")
    public void visualOnlyChangesNothingBeyondTheCrater(GameTestHelper t) {
        UpheavalConfig.world().worldDamage = UpheavalConfig.WorldDamage.VISUAL_ONLY;
        ground(t, 2);
        pavilion(t, 20, 20, 5);
        int roof = count(t, 8, 9, s -> s.is(Blocks.STONE_BRICKS));
        for (int k = 0; k < 4; k++) {
            explode(t, 20 + (k % 2 * 2 - 1) * 4, 2.6, 20 + (k / 2 * 2 - 1) * 4, 2f);
        }
        t.runAtTickTime(300, () -> {
            UpheavalConfig.world().worldDamage = UpheavalConfig.WorldDamage.FULL;
            t.assertTrue(count(t, 8, 9, s -> s.is(Blocks.STONE_BRICKS)) == roof, "the roof fell although world damage is visual only");
            t.assertTrue(count(t, s -> s.getBlock() instanceof RubbleBlock) == 0, "rubble was placed although world damage is visual only");
            t.succeed();
        });
    }

    /** Every block must be connected to the floor of the arena. */
    private static void assertNothingHangs(GameTestHelper t) {
        var level = t.getLevel();
        var seen = new java.util.HashSet<BlockPos>();
        var open = new java.util.ArrayDeque<BlockPos>();
        for (BlockPos p : BlockPos.betweenClosed(0, 0, 0, SIZE - 1, 0, SIZE - 1)) {
            seen.add(p.immutable());
            open.add(p.immutable());
        }
        while (!open.isEmpty()) {
            BlockPos p = open.poll();
            for (Direction d : Direction.values()) {
                BlockPos q = p.relative(d);
                if (q.getX() >= 0 && q.getZ() >= 0 && q.getY() >= 0 && q.getX() < SIZE && q.getZ() < SIZE && q.getY() < HEIGHT && !seen.contains(q)
                    && !level.getBlockState(t.absolutePos(q)).isAir()) {
                    seen.add(q);
                    open.add(q);
                }
            }
        }
        for (BlockPos p : BlockPos.betweenClosed(0, 0, 0, SIZE - 1, HEIGHT - 1, SIZE - 1)) {
            BlockState s = level.getBlockState(t.absolutePos(p));
            if (!s.isAir() && !seen.contains(p)) {
                StringBuilder column = new StringBuilder();
                for (int y = p.getY() + 1; y >= 0; y--) {
                    column.append(' ').append(y).append('=').append(level.getBlockState(t.absolutePos(p.atY(y))).getBlock().getName().getString());
                }
                throw t.assertionException(s + " is hanging in the air at " + p.toShortString() + ", column" + column);
            }
        }
    }

    // ---- Helpers ---------------------------------------------------------------------------------------------------

    /** Stone, then dirt, then one layer of grass whose top is at {@code height}. */
    private static void ground(GameTestHelper t, int height) {
        fill(t, 0, 0, 0, SIZE - 1, height - 1, SIZE - 1, Blocks.STONE.defaultBlockState());
        if (height > 3) {
            fill(t, 0, height - 3, 0, SIZE - 1, height - 2, SIZE - 1, Blocks.DIRT.defaultBlockState());
        }
        fill(t, 0, height - 1, 0, SIZE - 1, height - 1, SIZE - 1, Blocks.GRASS_BLOCK.defaultBlockState());
    }

    /** Nine by nine roof at height 8 on four corner pillars. */
    private static void pavilion(GameTestHelper t, int x, int z, int half) {
        BlockState brick = Blocks.STONE_BRICKS.defaultBlockState();
        fill(t, x - half, 8, z - half, x + half, 8, z + half, brick);
        for (int k = 0; k < 4; k++) {
            int px = x + (k % 2 * 2 - 1) * (half - 1);
            int pz = z + (k / 2 * 2 - 1) * (half - 1);
            fill(t, px, 2, pz, px, 7, pz, brick);
        }
    }

    private static void fill(GameTestHelper t, int x0, int y0, int z0, int x1, int y1, int z1, BlockState state) {
        for (BlockPos p : BlockPos.betweenClosed(t.absolutePos(new BlockPos(x0, y0, z0)), t.absolutePos(new BlockPos(x1, y1, z1)))) {
            t.getLevel().setBlock(p, state, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
        }
    }

    private static void explode(GameTestHelper t, double x, double y, double z, float power) {
        Vec3 p = t.absoluteVec(new Vec3(x, y, z));
        t.getLevel().explode(null, p.x, p.y, p.z, power, Level.ExplosionInteraction.TNT);
    }

    private static int count(GameTestHelper t, Predicate<BlockState> what) {
        return count(t, 0, HEIGHT, what);
    }

    private static int count(GameTestHelper t, int from, int to, Predicate<BlockState> what) {
        int n = 0;
        for (BlockPos p : BlockPos.betweenClosed(t.absolutePos(new BlockPos(0, from, 0)), t.absolutePos(new BlockPos(SIZE - 1, to - 1, SIZE - 1)))) {
            n += what.test(t.getLevel().getBlockState(p)) ? 1 : 0;
        }
        return n;
    }

    private static int items(GameTestHelper t, net.minecraft.world.item.Item item) {
        AABB area = AABB.encapsulatingFullBlocks(t.absolutePos(new BlockPos(-8, -8, -8)), t.absolutePos(new BlockPos(SIZE + 8, HEIGHT, SIZE + 8)));
        return t.getLevel().getEntitiesOfClass(ItemEntity.class, area, e -> e.getItem().is(item)).stream().mapToInt(e -> e.getItem().getCount()).sum();
    }
}
