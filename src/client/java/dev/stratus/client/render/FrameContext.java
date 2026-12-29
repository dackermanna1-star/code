package dev.stratus.client.render;

import dev.stratus.client.sim.WeatherSnapshot;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4fc;
import org.joml.Vector4fc;

/**
 * Everything the uniform upload needs to know about the frame that is about to be drawn.
 *
 * @param view       camera rotation
 * @param projection projection including view bobbing
 * @param fogColor   the colour vanilla fades distant terrain to
 */
public record FrameContext(ClientLevel level, Camera camera, Vec3 position, Matrix4fc view, Matrix4fc projection, Vector4fc fogColor,
		WeatherSnapshot weather, float partialTick) {
}
