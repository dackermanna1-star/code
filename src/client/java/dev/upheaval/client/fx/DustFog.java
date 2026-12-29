package dev.upheaval.client.fx;

import dev.upheaval.config.UpheavalConfig;
import net.minecraft.client.Camera;
import net.minecraft.util.Mth;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.material.FogType;
import org.joml.Vector4f;

/** How dust around the camera changes the game's fog. */
public final class DustFog {
    private static final float THICKEST = 7f;

    private DustFog() {
    }

    /** 0 = no dust, 1 = as thick as it gets. */
    public static float amount(Effects e, Camera camera) {
        float d = e.dust.cameraDensity;
        return d < 0.01f || !UpheavalConfig.client().visibilityFog || camera.getFluidInCamera() != FogType.NONE ? 0f : 1f - (1f - d) * (1f - d);
    }

    /** Interpolates in log space: the first bit of dust takes the horizon, the last bit takes the next few blocks. */
    public static float end(float end, float amount) {
        float far = Math.max(end, THICKEST + 1f);
        return (float) Math.exp(Mth.lerp(amount, Math.log(Math.min(far, 1024f)), Math.log(THICKEST)));
    }

    public static float start(float start, float amount) {
        return Mth.lerp(Math.min(amount * 2.5f, 1f), Math.min(start, 1024f), 0f);
    }

    /** Changes the colour in place, because the game clears the sky with the same object. */
    public static void tint(Effects e, Camera camera, float amount, Vector4f colour) {
        float sky = e.level.getBrightness(LightLayer.SKY, camera.blockPosition()) / 15f * (1f - e.level.getSkyDarken() / 12f);
        float block = e.level.getBrightness(LightLayer.BLOCK, camera.blockPosition()) / 15f;
        float light = Mth.clamp(Math.max(sky, block * block) * 0.92f, 0.05f, 1f);
        float mix = Math.min(amount * 1.7f, 0.96f);
        float[] c = e.dust.cameraColour;
        colour.x = Mth.lerp(mix, colour.x, c[0] * light);
        colour.y = Mth.lerp(mix, colour.y, c[1] * light);
        colour.z = Mth.lerp(mix, colour.z, c[2] * light);
    }
}
