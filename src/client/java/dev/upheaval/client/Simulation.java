package dev.upheaval.client;

import dev.upheaval.client.fx.Effects;
import dev.upheaval.client.sim.BlockLook;
import dev.upheaval.config.UpheavalConfig;
import net.minecraft.client.Minecraft;
import org.jspecify.annotations.Nullable;

/** Holds the effects of the level the player is in and replaces them when the level or the object limits change. */
public final class Simulation {
    private static @Nullable Effects effects;

    private Simulation() {
    }

    /** Effects for the current level, or null outside a world. */
    public static @Nullable Effects get() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.level == null) {
            drop();
            return null;
        }
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        if (effects == null || effects.level != mc.level || !effects.fits(cfg)) {
            drop();
            effects = new Effects(mc.level, cfg);
        }
        return effects;
    }

    public static void drop() {
        if (effects != null) {
            effects.close();
            effects = null;
        }
    }

    /** Sprites have moved in the atlas, so everything holding texture coordinates has to go. */
    public static void resourcesReloaded() {
        drop();
        BlockLook.clear();
    }
}
