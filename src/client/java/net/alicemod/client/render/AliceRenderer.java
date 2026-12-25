package net.alicemod.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import java.util.List;
import java.util.Map;
import net.alicemod.AliceMod;
import net.alicemod.client.AliceAnimator;
import net.alicemod.client.face.FaceMesh;
import net.alicemod.client.rig.BodyMesh;
import net.alicemod.client.rig.HairMesh;
import net.alicemod.client.rig.MeshWriter;
import net.alicemod.client.rig.Skeleton;
import net.alicemod.client.rig.SkirtMesh;
import net.alicemod.entity.AliceEntity;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.phys.AABB;
import org.jspecify.annotations.Nullable;

/**
 * Draws Alice. Vanilla's living renderer still handles placement, name tag and shadow, but its
 * model is empty: the body comes from the rig, submitted as one custom mesh.
 */
public class AliceRenderer extends LivingEntityRenderer<AliceEntity, AliceRenderState, AliceRenderer.EmptyModel> {
	private static final Identifier TEXTURE = AliceMod.id("textures/entity/alice.png");
	/** Model units to blocks: 33 units tall including hair, about 1.8 blocks. */
	private static final float SCALE = 0.875f / 16.0f;

	public AliceRenderer(EntityRendererProvider.Context context) {
		super(context, new EmptyModel(), 0.42f);
		this.addLayer(new RigLayer(this));
	}

	@Override
	public AliceRenderState createRenderState() {
		return new AliceRenderState();
	}

	@Override
	public void extractRenderState(AliceEntity entity, AliceRenderState state, float partialTick) {
		super.extractRenderState(entity, state, partialTick);
		AliceAnimator animator = AliceAnimator.of(entity);
		animator.update(entity, partialTick);
		animator.extract(state);
		this.itemModelResolver.updateForLiving(state.heldItem, entity.getMainHandItem(), ItemDisplayContext.THIRD_PERSON_RIGHT_HAND, entity);
	}

	/** Her name is in the captions already. It floats above her only if somebody gave her another one. */
	@Override
	protected boolean shouldShowName(AliceEntity entity, double distanceSq) {
		return super.shouldShowName(entity, distanceSq) && (entity.shouldShowName() || entity.hasCustomName() && entity == this.entityRenderDispatcher.crosshairPickEntity);
	}

	@Override
	public Identifier getTextureLocation(AliceRenderState state) {
		return TEXTURE;
	}

	@Override
	protected @Nullable RenderType getRenderType(AliceRenderState state, boolean visible, boolean translucent, boolean glowing) {
		return null;
	}

	@Override
	protected AABB getBoundingBoxForCulling(AliceEntity entity) {
		return super.getBoundingBoxForCulling(entity).inflate(0.5, 0.3, 0.5);
	}

	public static final class EmptyModel extends EntityModel<AliceRenderState> {
		private EmptyModel() {
			super(new ModelPart(List.of(), Map.of()));
		}
	}

	private static final class RigLayer extends RenderLayer<AliceRenderState, EmptyModel> {
		private RigLayer(RenderLayerParent<AliceRenderState, EmptyModel> parent) {
			super(parent);
		}

		@Override
		public void submit(PoseStack poseStack, SubmitNodeCollector collector, int light, AliceRenderState state, float yRot, float xRot) {
			if (state.isInvisible && state.isInvisibleToPlayer && !state.appearsGlowing()) {
				return;
			}
			boolean ghost = state.isInvisible;
			RenderType type = ghost ? RenderTypes.entityTranslucent(TEXTURE) : RenderTypes.entityCutout(TEXTURE);
			int tint = ghost ? 0x26FFFFFF : -1;
			int overlay = LivingEntityRenderer.getOverlayCoords(state, 0.0f);
			Skeleton skeleton = new Skeleton();
			skeleton.compute(state.rig);
			float distance = (float) Math.sqrt(state.distanceToCameraSq);

			poseStack.pushPose();
			// From vanilla's upside-down model space to the rig's: Y up, Z forward, sixteenths.
			poseStack.translate(0.0f, 1.501f, 0.0f);
			poseStack.scale(SCALE, -SCALE, -SCALE);
			collector.submitCustomGeometry(poseStack, type, (pose, consumer) -> {
				MeshWriter out = new MeshWriter().begin(pose, consumer, light, overlay, tint);
				BodyMesh.emit(out, skeleton, state.rig);
				SkirtMesh.emit(out, skeleton, state.skirtX, state.skirtZ);
				HairMesh.emit(out, skeleton, state.sway);
				new FaceMesh().emit(out, skeleton.head, state.face, distance);
			});
			if (!state.heldItem.isEmpty()) {
				poseStack.mulPose(skeleton.rightArm.end);
				poseStack.translate(0.0f, -1.3f, 0.4f);
				poseStack.scale(16.0f, 16.0f, 16.0f);
				poseStack.mulPose(Axis.XP.rotationDegrees(90.0f));
				state.heldItem.submit(poseStack, collector, light, overlay, state.outlineColor);
			}
			poseStack.popPose();
		}
	}
}
