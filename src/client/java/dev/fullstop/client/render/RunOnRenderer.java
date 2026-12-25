package dev.fullstop.client.render;

import dev.fullstop.FullStop;
import dev.fullstop.TimeStop;
import dev.fullstop.entity.RunOnEntity;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.MobRenderer;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;

public class RunOnRenderer extends MobRenderer<RunOnEntity, RunOnState, RunOnModel> {
	private static final Identifier TEXTURE = FullStop.id("textures/entity/run_on/run_on.png"), GLOW = FullStop.id("textures/entity/run_on/run_on_glow.png");

	public RunOnRenderer(EntityRendererProvider.Context ctx) {
		super(ctx, new RunOnModel(ctx.bakeLayer(RunOnModel.LAYER)), 2.4F);
		this.addLayer(new RenderLayer<>(this) {
			@Override
			public void submit(PoseStack pose, SubmitNodeCollector out, int light, RunOnState s, float yRot, float xRot) {
				float pulse = s.breaking > 0 ? 1 : 0.62F + 0.22F * Mth.sin(s.ageInTicks * 0.13F) + (s.action != RunOnEntity.IDLE ? 0.2F : 0);
				int c = (int) (Mth.clamp(pulse, 0, 1) * 255);
				out.submitModel(this.getParentModel(), s, pose, RenderTypes.eyes(GLOW), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, ARGB.color(255, c, c, c), null, 0, null);
				if (s.breaking > 0) {
					// lit from the inside
					int b = (int) (Mth.clamp(s.breaking * s.breaking * 1.2F, 0, 1) * 235);
					out.submitModel(this.getParentModel(), s, pose, RenderTypes.eyes(TEXTURE), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, ARGB.color(255, b, b, b), null, 0, null);
				}
			}
		});
	}

	@Override
	public Identifier getTextureLocation(RunOnState s) {
		return TEXTURE;
	}

	@Override
	public RunOnState createRenderState() {
		return new RunOnState();
	}

	@Override
	public void extractRenderState(RunOnEntity e, RunOnState s, float partial) {
		super.extractRenderState(e, s, partial);
		s.action = e.action();
		s.actionTime = e.actionTicks + (TimeStop.isFrozen(e) ? 0 : partial);
		s.breaking = e.breaking(partial);
		s.hasRedOverlay = false;
		s.deathTime = 0;
	}

	@Override
	protected float getWhiteOverlayProgress(RunOnState s) {
		return Mth.clamp((s.breaking - 0.55F) * 2.2F, 0, 1);
	}
}
