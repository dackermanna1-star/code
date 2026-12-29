package dev.stratus.client.render;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.stratus.client.lightning.BoltGeometry;
import dev.stratus.client.lightning.LightningDirector;
import net.minecraft.util.ARGB;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

/** Draws lightning channels as camera-facing ribbons with a hot core and a soft halo. */
final class BoltRenderer {
	private final Vector3f start = new Vector3f();
	private final Vector3f end = new Vector3f();
	private final Vector3f direction = new Vector3f();
	private final Vector3f side = new Vector3f();

	void render(WeatherRenderer renderer, RenderTarget main, FrameContext context, LightningDirector lightning) {
		BufferBuilder buffer = null;
		float now = lightning.clock() + context.partialTick();
		for (LightningDirector.Strike strike : lightning.strikes()) {
			BoltGeometry geometry = strike.geometry();
			if (geometry == null) {
				continue;
			}

			// The channel itself keeps glowing slightly between strokes.
			float brightness = Math.min(strike.brightness(now) * 1.15F, 1.0F);
			if (brightness < 0.02F) {
				continue;
			}

			if (buffer == null) {
				buffer = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.POSITION_TEX_COLOR);
			}

			this.addBolt(buffer, geometry, strike.position().subtract(context.position()), brightness);
		}

		if (buffer != null) {
			MeshData mesh = buffer.build();
			if (mesh != null) {
				renderer.drawMesh(main, StratusPipelines.BOLT, "Stratus lightning", mesh);
			}
		}
	}

	private void addBolt(BufferBuilder buffer, BoltGeometry geometry, Vec3 origin, float brightness) {
		float[] s = geometry.segments();
		for (int i = 0; i < s.length; i += BoltGeometry.STRIDE) {
			this.start.set((float) origin.x + s[i], (float) origin.y + s[i + 1], (float) origin.z + s[i + 2]);
			this.end.set((float) origin.x + s[i + 3], (float) origin.y + s[i + 4], (float) origin.z + s[i + 5]);
			float strength = s[i + 6];
			this.end.sub(this.start, this.direction);
			this.start.cross(this.direction, this.side);
			if (this.side.lengthSquared() < 1.0E-6F) {
				continue;
			}

			// Never thinner than a couple of pixels, otherwise far bolts flicker.
			float width = Math.max(1.2F, this.start.length() * 0.009F) * (0.45F + 0.55F * strength);
			this.side.normalize(width);
			int color = ARGB.colorFromFloat(Math.min(brightness * (0.35F + 0.65F * strength), 1.0F), 0.80F, 0.87F, 1.0F);
			this.vertex(buffer, this.start, -1.0F, 0.0F, color);
			this.vertex(buffer, this.end, -1.0F, 1.0F, color);
			this.vertex(buffer, this.end, 1.0F, 1.0F, color);
			this.vertex(buffer, this.start, 1.0F, 0.0F, color);
		}
	}

	private void vertex(BufferBuilder buffer, Vector3f position, float across, float v, int color) {
		buffer.addVertex(position.x + this.side.x * across, position.y + this.side.y * across, position.z + this.side.z * across)
				.setUv(across * 0.5F + 0.5F, v)
				.setColor(color);
	}
}
