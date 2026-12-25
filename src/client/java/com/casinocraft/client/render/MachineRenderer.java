package com.casinocraft.client.render;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.currency.Denomination;
import com.casinocraft.currency.Money;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import java.util.function.Consumer;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.OrderedSubmitNodeCollector;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.jspecify.annotations.Nullable;

/** Sets up the machine's frame, in which one unit is a model pixel, and provides the drawing vocabulary. */
abstract class MachineRenderer<T extends MachineBlockEntity, S extends MachineRenderState> implements BlockEntityRenderer<T, S> {
	private static final int VIEW_DISTANCE = 64;
	private static final int INTERIOR_LIGHT = 13;
	/** Beyond this distance details nobody could make out are left away. */
	private static final double DETAIL_DISTANCE = 20;
	private static final Identifier GLOW = CasinoCraft.id("textures/entity/glow.png");
	private static final Identifier GLASS = CasinoCraft.id("textures/entity/glass.png");
	/** The printed part of the bill icons; the rest of the item texture is empty. */
	private static final Sprite BILL = new Sprite(0, 6 / 32F, 1, 26 / 32F);
	private static final Style LED = Style.EMPTY.withFont(new FontDescription.Resource(CasinoCraft.id("led")));

	private final Font font;

	MachineRenderer(BlockEntityRendererProvider.Context context) {
		this.font = context.font();
	}

	@Override
	public void extractRenderState(T machine, S state, float partialTick, Vec3 camera, ModelFeatureRenderer.@Nullable CrumblingOverlay crumbling) {
		BlockEntityRenderer.super.extractRenderState(machine, state, partialTick, camera, crumbling);
		state.facing = machine.facing();
		state.light = LightTexture.pack(Math.max(LightTexture.block(state.lightCoords), INTERIOR_LIGHT), LightTexture.sky(state.lightCoords));
		// Wrapped, because float precision fades in worlds that have been running for months.
		state.time = machine.getLevel().getGameTime() % 24000 + partialTick;
		state.distanceSquared = camera.distanceToSqr(machine.center());
		state.insertProgress = machine.insertProgress(partialTick);
		state.inserted = state.insertProgress < 1 ? machine.insertedDenomination() : null;
	}

	@Override
	public void submit(S state, PoseStack poseStack, SubmitNodeCollector collector, CameraRenderState camera) {
		poseStack.pushPose();
		poseStack.translate(0.5F, 0, 0.5F);
		poseStack.mulPose(Axis.YP.rotationDegrees(-state.facing.toYRot()));
		poseStack.translate(-0.5F, 0, 0.5F);
		poseStack.scale(1 / 16F, 1 / 16F, 1 / 16F);
		this.draw(state, new Canvas(poseStack, collector, state, camera), state.distanceSquared < DETAIL_DISTANCE * DETAIL_DISTANCE);
		poseStack.popPose();
	}

	/** Draws the moving parts. {@code detailed} is false for distant machines. */
	protected abstract void draw(S state, Canvas canvas, boolean detailed);

	/** Machines are larger than the block that owns the renderer, so vanilla's visibility check is too strict. */
	@Override
	public boolean shouldRenderOffScreen() {
		return true;
	}

	@Override
	public int getViewDistance() {
		return VIEW_DISTANCE;
	}

	/** Smoothly swings between 0 and 1. */
	static float pulse(float time, float period) {
		return 0.5F + 0.5F * (float) Math.sin(time * 2 * Math.PI / period);
	}

	static int withAlpha(int color, float alpha) {
		return Math.round(Math.clamp(alpha, 0, 1) * 255) << 24 | color & 0xFFFFFF;
	}

	static int gray(double brightness) {
		int level = (int) Math.round(Math.clamp(brightness, 0, 1) * 255);
		return 0xFF000000 | level << 16 | level << 8 | level;
	}

	/** Collects the shapes of one machine for one frame. */
	final class Canvas {
		private final PoseStack poseStack;
		private final SubmitNodeCollector collector;
		private final S state;
		private final CameraRenderState camera;

		private Canvas(PoseStack poseStack, SubmitNodeCollector collector, S state, CameraRenderState camera) {
			this.poseStack = poseStack;
			this.collector = collector;
			this.state = state;
			this.camera = camera;
		}

		private void geometry(OrderedSubmitNodeCollector target, RenderType type, int light, Consumer<Mesh> shapes) {
			target.submitCustomGeometry(this.poseStack, type, (pose, vertices) -> shapes.accept(new Mesh(pose, vertices, light)));
		}

		/** Opaque shapes lit by the surroundings. */
		void solid(Identifier texture, Consumer<Mesh> shapes) {
			this.geometry(this.collector, RenderTypes.entitySolid(texture), this.state.light, shapes);
		}

		void parts(Consumer<Mesh> shapes) {
			this.solid(PartsAtlas.TEXTURE, shapes);
		}

		/** Opaque shapes that shine on their own. */
		void bright(Identifier texture, Consumer<Mesh> shapes) {
			this.geometry(this.collector, RenderTypes.entitySolid(texture), LightTexture.FULL_BRIGHT, shapes);
		}

		/** Self-illuminated shapes with transparency, drawn over everything solid. */
		void light(Consumer<Mesh> shapes) {
			this.light(PartsAtlas.TEXTURE, shapes);
		}

		void light(Identifier texture, Consumer<Mesh> shapes) {
			this.geometry(this.collector.order(1), RenderTypes.eyes(texture), LightTexture.FULL_BRIGHT, shapes);
		}

		/** Panes of glass, which have to come last. */
		void glass(Consumer<Mesh> shapes) {
			this.geometry(this.collector.order(3), RenderTypes.entityTranslucent(GLASS), this.state.light, shapes);
		}

		/** Runs {@code content} with the frame moved to a point. */
		void at(double x, double y, double z, Runnable content) {
			this.poseStack.pushPose();
			this.poseStack.translate(x, y, z);
			content.run();
			this.poseStack.popPose();
		}

		void rotated(Quaternionf rotation, Runnable content) {
			this.poseStack.pushPose();
			this.poseStack.mulPose(rotation);
			content.run();
			this.poseStack.popPose();
		}

		/** Soft halo that always faces the camera. */
		void glow(double x, double y, double z, double radius, int color) {
			if (color >>> 24 < 4) {
				return;
			}
			this.at(x, y, z, () -> this.rotated(Axis.YP.rotationDegrees(this.state.facing.toYRot()).mul(this.camera.orientation), () ->
				this.geometry(this.collector.order(2), RenderTypes.eyes(GLOW), LightTexture.FULL_BRIGHT,
					mesh -> mesh.color(color).screen(-radius, -radius, radius, radius, 0, Sprite.FULL))));
		}

		private void text(Component text, double x, double y, double z, double height, int color, double anchor) {
			var line = text.getVisualOrderText();
			float scale = (float) (height / 8);
			this.at(x, y, z, () -> {
				this.poseStack.scale(scale, -scale, scale);
				this.collector.order(1).submitText(this.poseStack, (float) (-(MachineRenderer.this.font.width(line) - 1) * anchor), -8, line, false,
					Font.DisplayMode.POLYGON_OFFSET, LightTexture.FULL_BRIGHT, color, 0, 0);
			});
		}

		/** Text standing on the baseline {@code y}; {@code height} is the height of a capital letter. */
		void centeredText(Component text, double x, double y, double z, double height, int color) {
			this.text(text, x, y, z, height, color, 0.5);
		}

		/** Seven-segment digits, limited in width. {@code anchor} is 0 for left, 0.5 for centred and 1 for right aligned. */
		void led(long amount, double x, double y, double z, double height, double maxWidth, int color, double anchor) {
			Component text = Component.literal(Money.format(amount)).withStyle(LED);
			double width = MachineRenderer.this.font.width(text) * height / 8;
			this.text(text, x, y, z, height * Math.min(1, maxWidth / width), color, anchor);
		}

		/** The coin or bill that was just inserted, sliding through the slot at the given point. */
		void insertedMoney(double x, double y, double z, boolean downwards) {
			Denomination money = this.state.inserted;
			if (money == null) {
				return;
			}
			double travel = 2.4 * (1 - this.state.insertProgress) * (1 - this.state.insertProgress);
			double fade = Math.min(1, travel / 0.5);
			if (money == Denomination.COIN) {
				double radius = 0.75 * fade;
				this.at(x, y + (downwards ? travel : 0), z + (downwards ? 0 : travel), () -> this.rotated(Axis.ZP.rotationDegrees(90), () ->
					this.parts(mesh -> mesh.at(0, -0.1, 0).disc(radius, 0.2, 12, PartsAtlas.COIN_FACE, PartsAtlas.COIN_EDGE, true))));
			} else {
				Identifier texture = CasinoCraft.id("textures/item/casino_bill_" + money.value() + ".png");
				double length = 1.5 * fade;
				this.at(x, y, z, () -> this.rotated(Axis.XP.rotationDegrees(downwards ? 80 : 12), () ->
					this.geometry(this.collector, RenderTypes.entityCutoutNoCull(texture), this.state.light,
						mesh -> mesh.top(-1.2, travel - length, 1.2, travel, 0, BILL))));
			}
		}
	}
}
