package dev.ashlar.draw;

import java.util.Arrays;

import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.vertex.VertexConsumer;
import org.joml.Matrix3x2f;
import org.joml.Matrix3x2fc;
import org.jspecify.annotations.Nullable;

import net.minecraft.client.gui.navigation.ScreenRectangle;
import net.minecraft.client.gui.render.TextureSetup;
import net.minecraft.client.gui.render.state.GuiElementRenderState;
import net.minecraft.util.Mth;

/**
 * Many coloured quads submitted to the GUI renderer as a single element.
 *
 * <p>Vanilla allocates one render state per {@code fill} and searches all previous ones for
 * overlaps, so a panel with fifty slots built from fills costs hundreds of objects and a quadratic
 * scan. A batch costs one object and one bounds check, keeps sub-pixel precision, and still goes
 * through the vanilla GUI pipeline, so it stays compatible with renderer replacements.
 */
final class QuadBatch implements GuiElementRenderState {
	private static final int INITIAL_QUADS = 24;

	private final RenderPipeline pipeline;
	private final Matrix3x2fc pose;
	private final @Nullable ScreenRectangle scissor;
	private float[] corners = new float[INITIAL_QUADS * 4];
	private int[] colors = new int[INITIAL_QUADS * 4];
	private int quads;
	private float minX = Float.MAX_VALUE;
	private float minY = Float.MAX_VALUE;
	private float maxX = -Float.MAX_VALUE;
	private float maxY = -Float.MAX_VALUE;
	private @Nullable ScreenRectangle bounds;

	QuadBatch(RenderPipeline pipeline, Matrix3x2fc pose, @Nullable ScreenRectangle scissor) {
		this.pipeline = pipeline;
		this.pose = new Matrix3x2f(pose);
		this.scissor = scissor;
	}

	void add(float x0, float y0, float x1, float y1, int topLeft, int bottomLeft, int bottomRight, int topRight) {
		int i = this.quads * 4;

		if (i == this.corners.length) {
			this.corners = Arrays.copyOf(this.corners, i * 2);
			this.colors = Arrays.copyOf(this.colors, i * 2);
		}

		this.corners[i] = x0;
		this.corners[i + 1] = y0;
		this.corners[i + 2] = x1;
		this.corners[i + 3] = y1;
		this.colors[i] = topLeft;
		this.colors[i + 1] = bottomLeft;
		this.colors[i + 2] = bottomRight;
		this.colors[i + 3] = topRight;
		this.quads++;

		this.minX = Math.min(this.minX, x0);
		this.minY = Math.min(this.minY, y0);
		this.maxX = Math.max(this.maxX, x1);
		this.maxY = Math.max(this.maxY, y1);
	}

	boolean isEmpty() {
		return this.quads == 0;
	}

	@Override
	public void buildVertices(VertexConsumer consumer) {
		for (int i = 0; i < this.quads * 4; i += 4) {
			float x0 = this.corners[i];
			float y0 = this.corners[i + 1];
			float x1 = this.corners[i + 2];
			float y1 = this.corners[i + 3];
			consumer.addVertexWith2DPose(this.pose, x0, y0).setColor(this.colors[i]);
			consumer.addVertexWith2DPose(this.pose, x0, y1).setColor(this.colors[i + 1]);
			consumer.addVertexWith2DPose(this.pose, x1, y1).setColor(this.colors[i + 2]);
			consumer.addVertexWith2DPose(this.pose, x1, y0).setColor(this.colors[i + 3]);
		}
	}

	@Override
	public RenderPipeline pipeline() {
		return this.pipeline;
	}

	@Override
	public TextureSetup textureSetup() {
		return TextureSetup.noTexture();
	}

	@Override
	public @Nullable ScreenRectangle scissorArea() {
		return this.scissor;
	}

	@Override
	public @Nullable ScreenRectangle bounds() {
		if (this.bounds == null && this.quads > 0) {
			int x = Mth.floor(this.minX);
			int y = Mth.floor(this.minY);
			ScreenRectangle area = new ScreenRectangle(x, y, Mth.ceil(this.maxX) - x, Mth.ceil(this.maxY) - y).transformMaxBounds(this.pose);
			this.bounds = this.scissor != null ? this.scissor.intersection(area) : area;
		}

		return this.bounds;
	}
}
