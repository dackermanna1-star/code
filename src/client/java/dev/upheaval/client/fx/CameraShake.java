package dev.upheaval.client.fx;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.upheaval.config.UpheavalConfig;

/** Shake that adds up over several events and dies away smoothly. Rotation only, so aim drifts back by itself. */
public final class CameraShake {
    private float trauma;
    private float old;
    private float time;

    /** @param amount 1 is a close, large explosion */
    public void add(float amount) {
        this.trauma = Math.min(this.trauma + amount * (1f - this.trauma * 0.6f), 1f);
    }

    public void tick() {
        this.old = this.trauma;
        this.trauma = Math.max(this.trauma * 0.93f - 0.008f, 0f);
        this.time = this.trauma > 0f ? this.time + 1f : 0f;
    }

    public void apply(PoseStack pose, float partial) {
        float t = this.old + (this.trauma - this.old) * partial;
        float strength = t * t * UpheavalConfig.client().cameraShake;
        if (strength < 1e-4f) {
            return;
        }
        // Sums of incommensurate sines: smooth, cheap, and without a visible period.
        float s = this.time + partial;
        pose.mulPose(Axis.XP.rotationDegrees(strength * 2.6f * wave(s, 1.31f, 2.17f, 0.4f)));
        pose.mulPose(Axis.YP.rotationDegrees(strength * 2.0f * wave(s, 1.13f, 1.93f, 2.1f)));
        pose.mulPose(Axis.ZP.rotationDegrees(strength * 3.2f * wave(s, 0.97f, 1.61f, 4.4f)));
    }

    private static float wave(float t, float a, float b, float phase) {
        return (float) (Math.sin(t * a + phase) * 0.6 + Math.sin(t * b + phase * 2.7) * 0.4);
    }

    public void clear() {
        this.trauma = 0f;
        this.old = 0f;
    }
}
