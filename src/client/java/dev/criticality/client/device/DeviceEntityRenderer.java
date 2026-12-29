package dev.criticality.client.device;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.criticality.block.DeviceBody;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.entity.NuclearDeviceEntity;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.AABB;

/** Draws live devices: armed ones blink with their beeper, dropped ones tip over into a nose-down fall. */
public final class DeviceEntityRenderer extends EntityRenderer<NuclearDeviceEntity, DeviceEntityRenderer.State> {
	public static final class State extends EntityRenderState {
		DeviceBody body = DeviceBody.LITTLE_BOY;
		float yRot;
		float fuse;
		boolean dropped;
	}

	public DeviceEntityRenderer(EntityRendererProvider.Context context) {
		super(context);
		shadowRadius = 0.8F;
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	public void extractRenderState(NuclearDeviceEntity entity, State state, float partialTick) {
		super.extractRenderState(entity, state, partialTick);
		state.body = entity.casing().getBlock() instanceof NuclearDeviceBlock block ? block.body() : DeviceBody.LITTLE_BOY;
		state.yRot = entity.getYRot(partialTick);
		state.fuse = entity.fuse() - partialTick;
		state.dropped = entity.isDropped();
	}

	@Override
	public void submit(State state, PoseStack pose, SubmitNodeCollector collector, CameraRenderState camera) {
		pose.pushPose();
		int overlay = OverlayTexture.NO_OVERLAY;
		if (state.dropped) {
			pose.translate(0.0F, state.boundingBoxHeight * 0.5F, 0.0F);
			pose.mulPose(Axis.YP.rotationDegrees(-state.yRot));
			if (!state.body.upright()) {
				float tip = 88.0F * (1.0F - (float) Math.exp(-state.ageInTicks / 24.0F));
				float wobble = 5.0F * (float) Math.exp(-state.ageInTicks / 60.0F);
				pose.mulPose(Axis.XP.rotationDegrees(tip + Mth.sin(state.ageInTicks * 0.23F) * wobble));
				pose.mulPose(Axis.YP.rotationDegrees(Mth.cos(state.ageInTicks * 0.19F) * wobble));
				pose.mulPose(Axis.ZP.rotationDegrees(state.ageInTicks * 2.2F));
			}
		} else {
			DeviceModels.orient(state.body, pose, state.yRot);
			// The last second glows steadily brighter, like Minecraft's own TNT.
			float rate = state.fuse > 60.0F ? 10.0F : state.fuse > 20.0F ? 5.0F : 2.0F;
			boolean lit = state.fuse % rate > rate * 0.7F;
			overlay = OverlayTexture.pack(OverlayTexture.u(lit ? 0.35F : Mth.clamp(1.0F - state.fuse / 20.0F, 0.0F, 1.0F) * 0.5F), OverlayTexture.v(false));
		}
		DeviceModels.submit(state.body, pose, collector, state.lightCoords, overlay, !state.dropped, state.distanceToCameraSq);
		pose.popPose();
		super.submit(state, pose, collector, camera);
	}

	@Override
	protected AABB getBoundingBoxForCulling(NuclearDeviceEntity entity) {
		return entity.getBoundingBox().inflate(3.0);
	}
}
