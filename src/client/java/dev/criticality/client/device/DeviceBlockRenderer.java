package dev.criticality.client.device;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.block.NuclearDeviceBlockEntity;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.blockentity.state.BlockEntityRenderState;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;

/** Draws placed devices. */
public final class DeviceBlockRenderer implements BlockEntityRenderer<NuclearDeviceBlockEntity, BlockEntityRenderState> {
	public DeviceBlockRenderer(BlockEntityRendererProvider.Context context) {
	}

	@Override
	public BlockEntityRenderState createRenderState() {
		return new BlockEntityRenderState();
	}

	@Override
	public void submit(BlockEntityRenderState state, PoseStack pose, SubmitNodeCollector collector, CameraRenderState camera) {
		if (!(state.blockState.getBlock() instanceof NuclearDeviceBlock block)) {
			return;
		}
		pose.pushPose();
		pose.translate(0.5F, 0.0F, 0.5F);
		DeviceModels.orient(block.body(), pose, state.blockState.getValue(NuclearDeviceBlock.FACING).toYRot());
		DeviceModels.submit(block.body(), pose, collector, state.lightCoords, OverlayTexture.NO_OVERLAY, true,
				camera.pos.distanceToSqr(state.blockPos.getX() + 0.5, state.blockPos.getY() + 0.5, state.blockPos.getZ() + 0.5));
		pose.popPose();
	}

	/** Casings are longer than their block, so they stay visible when the block itself leaves the view. */
	@Override
	public boolean shouldRenderOffScreen() {
		return true;
	}

	@Override
	public int getViewDistance() {
		return 192;
	}
}
