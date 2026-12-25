package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import dev.arcadecraft.ArcadeCraft;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.client.model.loading.v1.ExtraModelKey;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import net.minecraft.client.renderer.item.ItemModelResolver;
import net.minecraft.client.renderer.item.ItemStackRenderState;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import org.joml.Matrix4f;
import org.joml.Quaternionf;

/**
 * A list of things to draw for one machine, composed in machine space pixels while the render state is
 * extracted and submitted later. Renderers only describe where parts are; this class knows how to draw them.
 */
public final class Scene {
	private static final Identifier WHITE = ArcadeCraft.id("textures/entity/white.png");
	private static final Identifier BALL = ArcadeCraft.id("textures/entity/basketball.png");
	private static final Identifier NET = ArcadeCraft.id("textures/entity/net.png");
	private static final RenderType GLOW = RenderTypes.text(WHITE);
	private static final int BALL_RINGS = 10;
	private static final int BALL_SEGMENTS = 18;
	private static final int RIM_SEGMENTS = 24;
	private static final int RIM_SIDES = 6;
	private static final int NET_ROWS = 4;

	private final List<Node> nodes = new ArrayList<>();
	private final PoseStack pose = new PoseStack();
	private int light;

	private record Node(Matrix4f transform, Drawable drawable) {
	}

	@FunctionalInterface
	private interface Drawable {
		void submit(PoseStack pose, SubmitNodeCollector collector, CameraRenderState camera);
	}

	void begin(Direction facing, int light) {
		nodes.clear();
		this.light = light;
		pose.setIdentity();
		pose.translate(0.5F, 0, 0.5F);
		pose.mulPose(Axis.YP.rotationDegrees(-facing.toYRot()));
		pose.translate(-0.5F, 0, -0.5F);
		pose.scale(1 / 16F, 1 / 16F, 1 / 16F);
	}

	/** Current transform; one unit is one machine space pixel. */
	public PoseStack pose() {
		return pose;
	}

	private void add(Drawable drawable) {
		nodes.add(new Node(new Matrix4f(pose.last().pose()), drawable));
	}

	void submit(PoseStack stack, SubmitNodeCollector collector, CameraRenderState camera) {
		for (Node node : nodes) {
			stack.pushPose();
			stack.mulPose(node.transform);
			node.drawable.submit(stack, collector, camera);
			stack.popPose();
		}
	}

	// --- parts ---

	/** Draws a part model with its pivot at the current origin. */
	public void part(ExtraModelKey<BlockStateModel> key) {
		part(key, 1, 1, 1);
	}

	public void part(ExtraModelKey<BlockStateModel> key, float red, float green, float blue) {
		BlockStateModel model = MachineModels.get(key);
		if (model == null) {
			return;
		}
		pose.pushPose();
		pose.scale(16, 16, 16);
		pose.translate(-0.5F, -0.5F, -0.5F);
		int light = this.light;
		add((stack, collector, camera) -> collector.submitBlockModel(stack, RenderTypes.entityCutout(TextureAtlas.LOCATION_BLOCKS), model,
				red, green, blue, light, OverlayTexture.NO_OVERLAY, 0));
		pose.popPose();
	}

	public void partAt(ExtraModelKey<BlockStateModel> key, float x, float y, float z) {
		pose.pushPose();
		pose.translate(x, y, z);
		part(key);
		pose.popPose();
	}

	/** Draws an item centred on the current origin; {@code size} is the edge length of a full block in pixels. */
	public void item(ItemModelResolver resolver, ItemStack stack, Level level, float size, int seed) {
		if (stack.isEmpty()) {
			return;
		}
		ItemStackRenderState state = new ItemStackRenderState();
		resolver.updateForTopItem(state, stack, ItemDisplayContext.NONE, level, null, seed);
		pose.pushPose();
		pose.scale(size, size, size);
		int light = this.light;
		add((poseStack, collector, camera) -> state.submit(poseStack, collector, light, OverlayTexture.NO_OVERLAY, 0));
		pose.popPose();
	}

	// --- glowing surfaces ---

	/** Self-lit textured rectangle facing the player. */
	public void screen(RenderType texture, float x0, float y0, float x1, float y1, float z) {
		quad(texture, x0, y0, x1, y1, z, 0xFFFFFFFF);
	}

	/** Self-lit coloured rectangle facing the player, for lamps and LEDs. */
	public void lamp(float x0, float y0, float x1, float y1, float z, int color) {
		quad(GLOW, x0, y0, x1, y1, z, color);
	}

	private void quad(RenderType type, float x0, float y0, float x1, float y1, float z, int color) {
		add((stack, collector, camera) -> collector.submitCustomGeometry(stack, type, (last, buffer) -> {
			glowVertex(buffer, last, x0, y1, z, 0, 0, color);
			glowVertex(buffer, last, x0, y0, z, 0, 1, color);
			glowVertex(buffer, last, x1, y0, z, 1, 1, color);
			glowVertex(buffer, last, x1, y1, z, 1, 0, color);
		}));
	}

	private static void glowVertex(VertexConsumer buffer, PoseStack.Pose last, float x, float y, float z, float u, float v, int color) {
		buffer.addVertex(last, x, y, z).setColor(color).setUv(u, v).setLight(LightTexture.FULL_BRIGHT);
	}

	/** Row of marquee bulbs with a light running along it. */
	public void chaser(float x0, float x1, float y, float z, int count, float phase, int color) {
		add((stack, collector, camera) -> collector.submitCustomGeometry(stack, GLOW, (last, buffer) -> {
			for (int i = 0; i < count; i++) {
				float x = Mth.lerp(i / (float) (count - 1), x0, x1);
				float glow = Math.max(0.18F, 1 - Mth.positiveModulo(phase - i / 4F, 1) * 1.6F);
				int shade = shade(color, glow);
				glowVertex(buffer, last, x - 0.22F, y + 0.22F, z, 0, 0, shade);
				glowVertex(buffer, last, x - 0.22F, y - 0.22F, z, 0, 1, shade);
				glowVertex(buffer, last, x + 0.22F, y - 0.22F, z, 1, 1, shade);
				glowVertex(buffer, last, x + 0.22F, y + 0.22F, z, 1, 0, shade);
			}
		}));
	}

	static int shade(int color, float brightness) {
		int red = (int) ((color >> 16 & 0xFF) * brightness);
		int green = (int) ((color >> 8 & 0xFF) * brightness);
		int blue = (int) ((color & 0xFF) * brightness);
		return color & 0xFF000000 | red << 16 | green << 8 | blue;
	}

	/** Text that always faces the camera; {@code size} is the height of a line in pixels. */
	public void billboard(String text, float size, int color) {
		add((stack, collector, camera) -> {
			// Keep the position but replace the machine's rotation with the camera's.
			Matrix4f matrix = stack.last().pose();
			PoseStack facing = new PoseStack();
			facing.translate(matrix.m30(), matrix.m31(), matrix.m32());
			facing.mulPose(new Quaternionf(camera.orientation));
			float scale = size / 9 / 16;
			facing.scale(scale, -scale, scale);
			Font font = Minecraft.getInstance().font;
			collector.submitText(facing, -font.width(text) / 2F, -4, Component.literal(text).getVisualOrderText(), false,
					Font.DisplayMode.POLYGON_OFFSET, LightTexture.FULL_BRIGHT, color, 0, color >>> 24 > 128 ? 0xFF1A1020 : 0);
		});
	}

	// --- basketball meshes ---

	public void ball(float radius) {
		int light = this.light;
		add((stack, collector, camera) -> collector.submitCustomGeometry(stack, RenderTypes.entitySolid(BALL), (last, buffer) -> {
			for (int ring = 0; ring < BALL_RINGS; ring++) {
				float v0 = ring / (float) BALL_RINGS;
				float v1 = (ring + 1) / (float) BALL_RINGS;
				for (int segment = 0; segment < BALL_SEGMENTS; segment++) {
					float u0 = segment / (float) BALL_SEGMENTS;
					float u1 = (segment + 1) / (float) BALL_SEGMENTS;
					ballVertex(buffer, last, radius, u0, v0, light);
					ballVertex(buffer, last, radius, u1, v0, light);
					ballVertex(buffer, last, radius, u1, v1, light);
					ballVertex(buffer, last, radius, u0, v1, light);
				}
			}
		}));
	}

	private static void ballVertex(VertexConsumer buffer, PoseStack.Pose last, float radius, float u, float v, int light) {
		float longitude = u * Mth.TWO_PI;
		float latitude = (0.5F - v) * Mth.PI;
		float x = Mth.cos(latitude) * Mth.cos(longitude);
		float y = Mth.sin(latitude);
		float z = Mth.cos(latitude) * Mth.sin(longitude);
		buffer.addVertex(last, x * radius, y * radius, z * radius).setColor(0xFFFFFFFF).setUv(u, v)
				.setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(last, x, y, z);
	}

	/** Metal ring in the horizontal plane around the current origin. */
	public void rim(float radius, float tube, int color) {
		int light = this.light;
		add((stack, collector, camera) -> collector.submitCustomGeometry(stack, RenderTypes.entitySolid(WHITE), (last, buffer) -> {
			for (int segment = 0; segment < RIM_SEGMENTS; segment++) {
				for (int side = 0; side < RIM_SIDES; side++) {
					rimVertex(buffer, last, radius, tube, segment, side, color, light);
					rimVertex(buffer, last, radius, tube, segment, side + 1, color, light);
					rimVertex(buffer, last, radius, tube, segment + 1, side + 1, color, light);
					rimVertex(buffer, last, radius, tube, segment + 1, side, color, light);
				}
			}
		}));
	}

	private static void rimVertex(VertexConsumer buffer, PoseStack.Pose last, float radius, float tube, int segment, int side, int color, int light) {
		float around = segment * Mth.TWO_PI / RIM_SEGMENTS;
		float across = side * Mth.TWO_PI / RIM_SIDES;
		float nx = Mth.cos(across) * Mth.cos(around);
		float ny = Mth.sin(across);
		float nz = Mth.cos(across) * Mth.sin(around);
		buffer.addVertex(last, Mth.cos(around) * radius + nx * tube, ny * tube, Mth.sin(around) * radius + nz * tube).setColor(color)
				.setUv(0.5F, 0.5F).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(last, nx, ny, nz);
	}

	/**
	 * Tapered net hanging from the current origin.
	 *
	 * @param shake 1 right after a ball passed through, fading to 0
	 */
	public void net(float radius, float length, float shake, float time) {
		int light = this.light;
		add((stack, collector, camera) -> collector.submitCustomGeometry(stack, RenderTypes.entityCutoutNoCull(NET), (last, buffer) -> {
			for (int row = 0; row < NET_ROWS; row++) {
				for (int segment = 0; segment < RIM_SEGMENTS; segment++) {
					netVertex(buffer, last, radius, length, shake, time, segment, row, light);
					netVertex(buffer, last, radius, length, shake, time, segment, row + 1, light);
					netVertex(buffer, last, radius, length, shake, time, segment + 1, row + 1, light);
					netVertex(buffer, last, radius, length, shake, time, segment + 1, row, light);
				}
			}
		}));
	}

	private static void netVertex(VertexConsumer buffer, PoseStack.Pose last, float radius, float length, float shake, float time, int segment, int row, int light) {
		float drop = row / (float) NET_ROWS;
		float around = segment * Mth.TWO_PI / RIM_SEGMENTS;
		// The ball bulges the net on its way through, then the tail flicks.
		float bulge = shake * Mth.sin((drop + shake) * Mth.PI) * 0.9F;
		float r = radius * (1 - 0.42F * drop) + bulge;
		float y = -length * drop * (1 + 0.18F * shake * Mth.sin(time * 1.4F));
		float sway = shake * drop * drop * Mth.sin(time * 1.1F) * 0.9F;
		buffer.addVertex(last, Mth.cos(around) * r + sway, y, Mth.sin(around) * r).setColor(0xFFFFFFFF)
				.setUv(segment * 2F / RIM_SEGMENTS, drop).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light)
				.setNormal(last, Mth.cos(around), 0.3F, Mth.sin(around));
	}
}
