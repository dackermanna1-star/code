package dev.upheaval.world;

import dev.upheaval.Upheaval;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.registry.UpheavalBlocks;
import dev.upheaval.registry.RubbleBlock;
import java.util.IdentityHashMap;
import java.util.Locale;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.LiquidBlock;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/**
 * Maps block states to {@link Matter}. Tags decide where vanilla or a mod provides them; otherwise the block's sound
 * type is used, because it is the one physical hint every modded block already carries.
 */
public final class Materials {
    public static final TagKey<Block> NATURAL_GROUND = TagKey.create(Registries.BLOCK, Upheaval.id("natural_ground"));
    public static final TagKey<Block> PROTECTED = TagKey.create(Registries.BLOCK, Upheaval.id("protected"));

    // Client and server threads both read this in singleplayer, so each keeps its own table.
    private static final ThreadLocal<Map<BlockState, BlockMaterial>> CACHE = ThreadLocal.withInitial(IdentityHashMap::new);
    private static volatile int generation;
    private static final ThreadLocal<int[]> SEEN = ThreadLocal.withInitial(() -> new int[1]);

    private Materials() {
    }

    /** Drops cached results; call when tags or overrides change. */
    public static void invalidate() {
        generation++;
    }

    public static BlockMaterial of(BlockState state) {
        Map<BlockState, BlockMaterial> cache = CACHE.get();
        int[] seen = SEEN.get();
        if (seen[0] != generation) {
            seen[0] = generation;
            cache.clear();
        }
        BlockMaterial m = cache.get(state);
        if (m == null) {
            m = resolve(state);
            cache.put(state, m);
        }
        return m;
    }

    private static BlockMaterial resolve(BlockState state) {
        Matter matter = classify(state);
        Block block = state.getBlock();
        boolean fluid = block instanceof LiquidBlock;
        boolean solid = !state.isAir() && !fluid && !state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).isEmpty();
        boolean immovable = !state.isAir() && !fluid
            && (block.defaultDestroyTime() < 0 || block.getExplosionResistance() >= 600f || state.is(PROTECTED) || listed(block));
        // Leaves are listed as natural in many packs, but they hang from trunks rather than being ground.
        boolean natural = state.is(NATURAL_GROUND) && matter != Matter.FOLIAGE && matter != Matter.WOOD;
        return new BlockMaterial(matter, solid && matter != Matter.PLANT, natural, immovable);
    }

    private static boolean listed(Block block) {
        var blocks = UpheavalConfig.world().protectedBlocks;
        return !blocks.isEmpty() && blocks.contains(BuiltInRegistries.BLOCK.getKey(block).toString());
    }

    private static Matter classify(BlockState state) {
        Block block = state.getBlock();
        String id = BuiltInRegistries.BLOCK.getKey(block).toString();
        String forced = UpheavalConfig.world().materialOverrides.get(id);
        if (forced != null) {
            try {
                return Matter.valueOf(forced.toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                Upheaval.LOGGER.warn("Unknown material '{}' for {} in upheaval.json", forced, id);
            }
        }
        if (block instanceof RubbleBlock rubble) {
            return rubble.kind.matter;
        }
        if (state.is(BlockTags.LEAVES)) {
            return Matter.FOLIAGE;
        }
        if (state.is(BlockTags.LOGS) || state.is(BlockTags.PLANKS)) {
            return Matter.WOOD;
        }
        if (state.is(BlockTags.SAND) || state.is(BlockTags.CONCRETE_POWDER)) {
            return Matter.SAND;
        }
        if (state.is(Blocks.CLAY) || state.is(Blocks.MUD) || state.is(Blocks.PACKED_MUD) || state.is(Blocks.MUDDY_MANGROVE_ROOTS)) {
            return Matter.CLAY;
        }
        if (state.is(BlockTags.NYLIUM)) {
            return Matter.ROCK;
        }
        if (state.is(BlockTags.DIRT) || state.is(Blocks.FARMLAND) || state.is(Blocks.DIRT_PATH)) {
            boolean grassy = state.is(Blocks.GRASS_BLOCK) || state.is(Blocks.PODZOL) || state.is(Blocks.MYCELIUM)
                || state.is(Blocks.MOSS_BLOCK) || state.is(Blocks.PALE_MOSS_BLOCK) || state.is(Blocks.DIRT_PATH);
            return grassy ? Matter.TURF : Matter.SOIL;
        }
        if (state.is(BlockTags.ICE)) {
            return Matter.ICE;
        }
        if (state.is(BlockTags.WOOL) || state.is(BlockTags.WOOL_CARPETS)) {
            return Matter.FABRIC;
        }
        if (state.canBeReplaced() && !state.is(BlockTags.SNOW) || state.is(BlockTags.FLOWERS) || state.is(BlockTags.SAPLINGS) || state.is(BlockTags.CROPS)) {
            return Matter.PLANT;
        }
        return bySound(state, block, id);
    }

    private static Matter bySound(BlockState state, Block block, String id) {
        SoundType s = state.getSoundType();
        if (s == SoundType.WOOD || s == SoundType.NETHER_WOOD || s == SoundType.CHERRY_WOOD || s == SoundType.BAMBOO_WOOD || s == SoundType.BAMBOO
            || s == SoundType.LADDER || s == SoundType.SCAFFOLDING || s == SoundType.CHISELED_BOOKSHELF || s == SoundType.SHELF || s == SoundType.HANGING_SIGN
            || s == SoundType.NETHER_WOOD_HANGING_SIGN || s == SoundType.CHERRY_WOOD_HANGING_SIGN || s == SoundType.BAMBOO_WOOD_HANGING_SIGN
            || s == SoundType.MANGROVE_ROOTS || s == SoundType.STEM || s == SoundType.CREAKING_HEART) {
            return Matter.WOOD;
        }
        if (s == SoundType.GLASS || s == SoundType.AMETHYST || s == SoundType.AMETHYST_CLUSTER || s == SoundType.DECORATED_POT || s == SoundType.FROGLIGHT) {
            return Matter.GLASS;
        }
        if (s == SoundType.METAL || s == SoundType.IRON || s == SoundType.COPPER || s == SoundType.COPPER_BULB || s == SoundType.COPPER_GRATE
            || s == SoundType.NETHERITE_BLOCK || s == SoundType.ANVIL || s == SoundType.CHAIN || s == SoundType.LANTERN || s == SoundType.HEAVY_CORE
            || s == SoundType.VAULT || s == SoundType.TRIAL_SPAWNER || s == SoundType.SPAWNER || s == SoundType.LODESTONE) {
            return Matter.METAL;
        }
        if (s == SoundType.SAND || s == SoundType.SUSPICIOUS_SAND || s == SoundType.SOUL_SAND) {
            return Matter.SAND;
        }
        if (s == SoundType.GRAVEL || s == SoundType.SUSPICIOUS_GRAVEL) {
            return state.is(Blocks.GRAVEL) || state.is(Blocks.SUSPICIOUS_GRAVEL) ? Matter.GRAVEL : Matter.SOIL;
        }
        if (s == SoundType.SOUL_SOIL || s == SoundType.ROOTED_DIRT) {
            return Matter.SOIL;
        }
        if (s == SoundType.MUD || s == SoundType.PACKED_MUD || s == SoundType.SLIME_BLOCK || s == SoundType.HONEY_BLOCK || s == SoundType.RESIN) {
            return Matter.CLAY;
        }
        if (s == SoundType.SNOW || s == SoundType.POWDER_SNOW) {
            return Matter.SNOW;
        }
        if (s == SoundType.WOOL || s == SoundType.SPONGE || s == SoundType.WET_SPONGE || s == SoundType.COBWEB) {
            return Matter.FABRIC;
        }
        if (s == SoundType.GRASS || s == SoundType.WET_GRASS || s == SoundType.CROP || s == SoundType.HARD_CROP || s == SoundType.VINE || s == SoundType.MOSS
            || s == SoundType.MOSS_CARPET || s == SoundType.AZALEA || s == SoundType.FLOWERING_AZALEA || s == SoundType.CHERRY_LEAVES || s == SoundType.AZALEA_LEAVES
            || s == SoundType.WART_BLOCK || s == SoundType.SHROOMLIGHT || s == SoundType.ROOTS || s == SoundType.FUNGUS || s == SoundType.CORAL_BLOCK
            || s == SoundType.SCULK || s == SoundType.BIG_DRIPLEAF || s == SoundType.CACTUS_FLOWER) {
            return Matter.FOLIAGE;
        }
        // Everything left sounds like stone. Worked stone breaks along courses and sheds mortar dust.
        String path = id.substring(id.indexOf(':') + 1);
        for (String worked : new String[] {"brick", "tile", "polished", "smooth", "cut_", "chiseled", "concrete", "glazed", "pillar", "quartz", "cobble", "wall", "slab", "stairs", "purpur"}) {
            if (path.contains(worked)) {
                return Matter.MASONRY;
            }
        }
        return Matter.ROCK;
    }

    public static boolean isTreeLog(BlockState state) {
        return state.is(BlockTags.LOGS);
    }

    public static boolean isNaturalLeaf(BlockState state) {
        return state.is(BlockTags.LEAVES)
            && !state.getOptionalValue(net.minecraft.world.level.block.LeavesBlock.PERSISTENT).orElse(false);
    }

    /** Contents and state would be lost if such a block were turned into debris. */
    public static boolean hasContents(BlockState state) {
        return state.getBlock() instanceof EntityBlock;
    }

    /** What a block looks like after being shocked but not destroyed, or null if it does not visibly change. */
    public static @Nullable BlockState cracked(BlockState state, FastRandom rng) {
        if (state.is(Blocks.GRASS_BLOCK) || state.is(Blocks.MYCELIUM) || state.is(Blocks.PODZOL) || state.is(Blocks.MOSS_BLOCK) || state.is(Blocks.DIRT_PATH)
            || state.is(Blocks.FARMLAND)) {
            return rng.chance(0.4f) ? Blocks.COARSE_DIRT.defaultBlockState() : Blocks.DIRT.defaultBlockState();
        }
        if (state.is(Blocks.STONE)) {
            return Blocks.COBBLESTONE.defaultBlockState();
        }
        if (state.is(Blocks.DEEPSLATE)) {
            return Blocks.COBBLED_DEEPSLATE.defaultBlockState();
        }
        if (state.is(Blocks.STONE_BRICKS)) {
            return Blocks.CRACKED_STONE_BRICKS.defaultBlockState();
        }
        if (state.is(Blocks.DEEPSLATE_BRICKS)) {
            return Blocks.CRACKED_DEEPSLATE_BRICKS.defaultBlockState();
        }
        if (state.is(Blocks.DEEPSLATE_TILES)) {
            return Blocks.CRACKED_DEEPSLATE_TILES.defaultBlockState();
        }
        if (state.is(Blocks.NETHER_BRICKS)) {
            return Blocks.CRACKED_NETHER_BRICKS.defaultBlockState();
        }
        if (state.is(Blocks.POLISHED_BLACKSTONE_BRICKS)) {
            return Blocks.CRACKED_POLISHED_BLACKSTONE_BRICKS.defaultBlockState();
        }
        return null;
    }

    /** Block left behind when a chunk containing {@code state} comes to rest. {@code up} is where its +Y now points. */
    public static BlockState landed(BlockState state, FastRandom rng, net.minecraft.core.Direction.Axis pillarAxis) {
        if (state.hasProperty(RotatedPillarBlock.AXIS)) {
            return state.setValue(RotatedPillarBlock.AXIS, pillarAxis);
        }
        BlockState cracked = cracked(state, rng);
        return cracked != null ? cracked : state;
    }

    public static RubbleBlock.@Nullable Kind rubbleKind(BlockState state) {
        Matter m = of(state).matter();
        return switch (m) {
            case ROCK, GRAVEL -> {
                SoundType s = state.getSoundType();
                yield s == SoundType.DEEPSLATE || s == SoundType.BASALT ? RubbleBlock.Kind.DEEPSLATE : RubbleBlock.Kind.STONE;
            }
            case MASONRY -> {
                SoundType s = state.getSoundType();
                yield s == SoundType.DEEPSLATE_BRICKS || s == SoundType.DEEPSLATE_TILES || s == SoundType.POLISHED_DEEPSLATE ? RubbleBlock.Kind.DEEPSLATE : RubbleBlock.Kind.MASONRY;
            }
            case SOIL, TURF, CLAY -> RubbleBlock.Kind.SOIL;
            case SAND -> RubbleBlock.Kind.SAND;
            case WOOD -> RubbleBlock.Kind.TIMBER;
            default -> null;
        };
    }

    public static Block rubbleBlock(RubbleBlock.Kind kind) {
        return UpheavalBlocks.RUBBLE.get(kind);
    }
}
