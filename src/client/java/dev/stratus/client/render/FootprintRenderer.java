package dev.stratus.client.render;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.stratus.client.StratusClient;
import dev.stratus.client.detail.FootprintTracker;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/** Draws the prints recorded by {@link FootprintTracker} as fading ground decals. */
final class FootprintRenderer {
	void render(WeatherRenderer renderer, RenderTarget main, FrameContext context) {
		FootprintTracker tracker = StratusClient.get().footprints();
		if (tracker.isEmpty()) {
			return;
		}

		Vec3 camera = context.position();
		BufferBuilder buffer = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.POSITION_TEX_COLOR);
		tracker.forEach(context.partialTick(), (x, y, z, yaw, size, color, alpha) -> {
			float px = (float) (x - camera.x);
			float py = (float) (y - camera.y) + 0.012F;
			float pz = (float) (z - camera.z);
			float sin = Mth.sin(yaw);
			float cos = Mth.cos(yaw);
			int argb = ARGB.color(Math.round(alpha * 255.0F), color);
			float half = size * 0.5F;
			float length = size;
			corner(buffer, px, py, pz, -half, -length, sin, cos, 0.0F, 0.0F, argb);
			corner(buffer, px, py, pz, -half, length, sin, cos, 0.0F, 1.0F, argb);
			corner(buffer, px, py, pz, half, length, sin, cos, 1.0F, 1.0F, argb);
			corner(buffer, px, py, pz, half, -length, sin, cos, 1.0F, 0.0F, argb);
		});
		MeshData mesh = buffer.build();
		if (mesh != null) {
			renderer.drawMesh(main, StratusPipelines.FOOTPRINT, "Stratus footprints", mesh);
		}
	}

	private static void corner(BufferBuilder buffer, float x, float y, float z, float right, float forward, float sin, float cos, float u, float v, int color) {
		// Minecraft yaw: 0 faces +z, 90 degrees faces -x.
		buffer.addVertex(x + right * cos - forward * sin, y, z + right * sin + forward * cos).setUv(u, v).setColor(color);
	}
}
