package dev.upheaval.client.fx;

import dev.upheaval.config.UpheavalConfig;
import net.minecraft.client.Minecraft;

/**
 * Keeps frame time and physics time within budget by scaling how much new debris is spawned and how much detail it
 * gets. Existing debris is never removed, so adjustments are not visible as popping.
 */
public final class Governor {
    private static final float FLOOR = 0.25f;

    private float quality = 1f;
    private float frameMs = 16f;
    private float physicsMs;
    private float drawMs;
    private float drawing;
    private long lastFrame;

    /** 0.25..1 */
    public float quality() {
        return UpheavalConfig.client().adaptiveQuality ? this.quality : 1f;
    }

    public float frameMs() {
        return this.frameMs;
    }

    public float physicsMs() {
        return this.physicsMs;
    }

    /** CPU time per frame for building and submitting everything this mod draws. */
    public float drawMs() {
        return this.drawMs;
    }

    public void drew(long nanos) {
        this.drawing += nanos / 1e6f;
    }

    public void frame() {
        this.drawMs += (this.drawing - this.drawMs) * 0.08f;
        this.drawing = 0f;
        long now = System.nanoTime();
        float ms = (now - this.lastFrame) / 1e6f;
        this.lastFrame = now;
        // Ignore pauses such as loading screens.
        if (ms < 250f) {
            this.frameMs += (ms - this.frameMs) * 0.08f;
        }
    }

    /** @param load share of the object budget in use, 0..1 */
    public void tick(float spentMs, float load) {
        this.physicsMs += (spentMs - this.physicsMs) * 0.1f;
        UpheavalConfig.Client cfg = UpheavalConfig.client();
        Minecraft mc = Minecraft.getInstance();
        // A frame limit below the target is a choice, not a problem to solve.
        int goal = Math.min(cfg.targetFps, Math.max(mc.options.framerateLimit().get(), 20));
        boolean slowFrames = this.frameMs > 1000f / goal * 1.12f && load > 0.04f;
        boolean slowPhysics = this.physicsMs > cfg.physicsBudgetMs;
        if (slowFrames || slowPhysics) {
            this.quality = Math.max(this.quality - 0.03f, FLOOR);
        } else {
            this.quality = Math.min(this.quality + 0.006f, 1f);
        }
    }
}
