package dev.umbralight.client.engine;

import java.util.OptionalInt;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.Std140Builder;
import com.mojang.blaze3d.buffers.Std140SizeCalculator;
import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.systems.CommandEncoder;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.minecraft.client.renderer.MappableRingBuffer;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;

import dev.umbralight.Umbralight;

/** Adds the light that dust and moisture scatter out of flashlight beams. One additive full-screen draw while a beam is on. */
final class BeamPass implements AutoCloseable {
	private static final RenderPipeline PIPELINE = RenderPipeline.builder()
		.withLocation(Umbralight.id("pipeline/beam"))
		.withVertexShader(Umbralight.id("core/fullscreen"))
		.withFragmentShader(Umbralight.id("core/beam"))
		.withSampler("DepthSampler")
		.withUniform("UmbraBeam", UniformType.UNIFORM_BUFFER)
		.withBlend(BlendFunction.ADDITIVE)
		.withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST)
		.withDepthWrite(false)
		.withCull(false)
		.withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES)
		.build();
	private static final int UNIFORM_SIZE = new Std140SizeCalculator().putMat4f().putVec4().get();

	private final MappableRingBuffer uniforms = new MappableRingBuffer(
		() -> "Umbralight beam", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, UNIFORM_SIZE
	);
	private final Matrix4f inverse = new Matrix4f();

	void draw(RenderTarget target, Matrix4fc view, Matrix4fc projection, float density, float seconds, int steps) {
		projection.mul(view, this.inverse).invert();
		CommandEncoder encoder = RenderSystem.getDevice().createCommandEncoder();
		GpuBuffer buffer = this.uniforms.currentBuffer();
		try (GpuBuffer.MappedView mapped = encoder.mapBuffer(buffer, false, true)) {
			Std140Builder.intoBuffer(mapped.data()).putMat4f(this.inverse).putVec4(density, seconds, steps, 0.0F);
		}
		try (RenderPass pass = encoder.createRenderPass(() -> "Umbralight beam", target.getColorTextureView(), OptionalInt.empty())) {
			pass.setPipeline(PIPELINE);
			pass.bindTexture("DepthSampler", target.getDepthTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
			pass.setUniform("UmbraBeam", buffer);
			pass.draw(0, 3);
		}
		this.uniforms.rotate();
	}

	@Override
	public void close() {
		this.uniforms.close();
	}
}
