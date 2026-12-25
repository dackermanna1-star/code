package dev.fullstop.client.render;

import dev.fullstop.FullStop;
import dev.fullstop.entity.RunOnEntity;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.geom.ModelLayerLocation;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.util.Mth;

/** Four arms, one eye, far too many clauses. */
public class RunOnModel extends EntityModel<RunOnState> {
	public static final ModelLayerLocation LAYER = new ModelLayerLocation(FullStop.id("run_on"), "main");
	private static final int QUILLS = 9;

	private final ModelPart hips, torso, head, jaw, eye;
	private final ModelPart[] arm = new ModelPart[4], fore = new ModelPart[4], thigh = new ModelPart[2], shin = new ModelPart[2], quill = new ModelPart[QUILLS];

	public RunOnModel(ModelPart root) {
		super(root);
		this.hips = root.getChild("hips");
		this.torso = this.hips.getChild("torso");
		this.head = this.torso.getChild("head");
		this.jaw = this.head.getChild("jaw");
		this.eye = this.head.getChild("eye");
		for (int i = 0; i < 4; i++) {
			this.arm[i] = this.torso.getChild("arm" + i);
			this.fore[i] = this.arm[i].getChild("fore");
		}
		for (int i = 0; i < 2; i++) {
			this.thigh[i] = this.hips.getChild("thigh" + i);
			this.shin[i] = this.thigh[i].getChild("shin");
		}
		for (int i = 0; i < QUILLS; i++) this.quill[i] = (i < 4 ? this.head : this.torso).getChild("quill" + i);
	}

	public static LayerDefinition create() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition hips = mesh.getRoot().addOrReplaceChild("hips", CubeListBuilder.create().texOffs(120, 100).addBox(-15, -8, -10, 30, 14, 20), PartPose.offset(0, -18, 0));
		for (int i = 0; i < 2; i++) {
			float s = i == 0 ? -1 : 1;
			PartDefinition thigh = hips.addOrReplaceChild("thigh" + i, CubeListBuilder.create().texOffs(i * 60, 130).addBox(-7, 0, -7, 14, 22, 14), PartPose.offset(s * 11, 4, 0));
			thigh.addOrReplaceChild("shin", CubeListBuilder.create().texOffs(20 + i * 60, 96).addBox(-6, 0, -6, 12, 14, 12).texOffs(i * 72, 60).addBox(-9, 10, -14, 18, 6, 22), PartPose.offset(0, 22, 0));
		}
		PartDefinition torso = hips.addOrReplaceChild("torso", CubeListBuilder.create()
			.texOffs(100, 60).addBox(-13, -22, -9, 26, 20, 18)
			.texOffs(0, 0).addBox(-23, -52, -14, 46, 32, 28)
			.texOffs(150, 8).addBox(-15, -58, -8, 30, 8, 18), PartPose.offset(0, -4, 0));
		PartDefinition head = torso.addOrReplaceChild("head", CubeListBuilder.create().texOffs(150, 40).addBox(-11, -20, -15, 22, 18, 20), PartPose.offset(0, -52, -8));
		head.addOrReplaceChild("jaw", CubeListBuilder.create().texOffs(100, 150).addBox(-9, 0, -14, 18, 5, 16), PartPose.offset(0, -3, 0));
		head.addOrReplaceChild("eye", CubeListBuilder.create().texOffs(0, 191).addBox(-31, -31, 0, 62, 62, 1), PartPose.offsetAndRotation(0, -11, -15.4F, 0, 0, 0).withScale(0.235F));
		for (int i = 0; i < 4; i++) {
			float s = i % 2 == 0 ? -1 : 1;
			boolean upper = i < 2;
			CubeListBuilder a = upper ? CubeListBuilder.create().texOffs(20 + i * 50, 4).addBox(-7, -5, -7, 14, 34, 14).texOffs(60, 120).addBox(-9, -8, -9, 18, 12, 18)
				: CubeListBuilder.create().texOffs(10 + i * 30, 40).addBox(-4.5F, -3, -4.5F, 9, 26, 9);
			CubeListBuilder f = upper ? CubeListBuilder.create().texOffs(120 + i * 40, 130).addBox(-6, 0, -6, 12, 30, 12).texOffs(110, 10 + i * 30).addBox(-9, 26, -9, 18, 17, 18)
				: CubeListBuilder.create().texOffs(30 + i * 30, 150).addBox(-3.5F, 0, -3.5F, 7, 24, 7).texOffs(10 + i * 40, 100).addBox(-6, 21, -6, 12, 11, 12);
			torso.addOrReplaceChild("arm" + i, a, upper ? PartPose.offset(s * 30, -45, 0) : PartPose.offset(s * 19, -22, -4)).addOrReplaceChild("fore", f, PartPose.offset(0, upper ? 28 : 22, 0));
		}
		for (int i = 0; i < QUILLS; i++) {
			CubeListBuilder q = CubeListBuilder.create().texOffs(192 + i % 3 * 18, 192 + i / 3 * 4).addBox(-2, -26, -2, 4, 26, 4).texOffs(196 + i % 3 * 16, 196).addBox(-1, -36, -1, 2, 10, 2);
			if (i < 4) head.addOrReplaceChild("quill" + i, q, PartPose.offsetAndRotation(-8 + i * 5.4F, -19, -2, -0.55F - (i % 2) * 0.22F, 0, (i - 1.5F) * 0.30F).withScale(0.72F));
			else torso.addOrReplaceChild("quill" + i, q, PartPose.offsetAndRotation(-17 + (i - 4) * 8.5F, -50, 11, -0.95F - (i % 2) * 0.25F, 0, (i - 6) * 0.30F));
		}
		return LayerDefinition.create(mesh, 256, 256);
	}

	private static float bump(float t, float a, float peak, float b) {
		if (t <= a || t >= b) return 0;
		float k = t < peak ? (t - a) / (peak - a) : (b - t) / (b - peak);
		return k * k * (3 - 2 * k);
	}

	@Override
	public void setupAnim(RunOnState s) {
		super.setupAnim(s);
		float age = s.ageInTicks, walk = s.walkAnimationPos * 0.42F, amp = Math.min(1, s.walkAnimationSpeed * 1.4F);
		this.head.yRot = s.yRot * Mth.DEG_TO_RAD * 0.8F;
		this.head.xRot = s.xRot * Mth.DEG_TO_RAD * 0.7F + 0.12F;
		this.eye.zRot = age * 0.045F;
		this.jaw.xRot = 0.08F + 0.06F * Mth.sin(age * 0.31F) + 0.05F * Mth.sin(age * 0.83F);    // muttering
		this.torso.xRot = 0.16F + 0.03F * Mth.sin(age * 0.06F);
		this.torso.yRot = Mth.sin(walk) * 0.16F * amp;
		this.torso.zRot = Mth.cos(walk) * 0.05F * amp;
		this.hips.y += -Mth.abs(Mth.sin(walk)) * 2.4F * amp;
		for (int i = 0; i < 2; i++) {
			float p = walk + i * Mth.PI;
			this.thigh[i].xRot = Mth.sin(p) * 0.62F * amp - 0.10F;
			this.shin[i].xRot = 0.10F + Math.max(0, Mth.cos(p)) * 0.75F * amp;
		}
		for (int i = 0; i < 4; i++) {
			float side = i % 2 == 0 ? 1 : -1, p = walk + (i % 2 == 0 ? Mth.PI : 0) + i * 0.4F;
			boolean upper = i < 2;
			this.arm[i].xRot = -Mth.sin(p) * 0.5F * amp - (upper ? 0.06F : 0.75F) + 0.05F * Mth.sin(age * 0.07F + i);
			this.arm[i].zRot = side * ((upper ? 0.24F : 0.42F) + 0.03F * Mth.sin(age * 0.05F + i * 2));
			this.fore[i].xRot = -(upper ? 0.42F : 0.95F) - 0.1F * Mth.sin(age * 0.08F + i * 1.3F);
		}
		for (int i = 0; i < QUILLS; i++) this.quill[i].xRot += 0.05F * Mth.sin(age * 0.11F + i);

		float t = s.actionTime;
		if (s.action == RunOnEntity.SLAM) {
			float up = bump(t, 0, 12, 18), down = bump(t, 13, 17.5F, RunOnEntity.SLAM_TICKS);
			this.torso.xRot += -0.45F * up + 0.72F * down;
			this.hips.y += 9 * down;
			for (int i = 0; i < 4; i++) {
				this.arm[i].xRot = Mth.lerp(Math.max(up, down), this.arm[i].xRot, -2.9F * up - 1.15F * down);
				this.arm[i].zRot *= 1 - 0.7F * down;
				this.fore[i].xRot = Mth.lerp(Math.max(up, down), this.fore[i].xRot, -0.35F * up - 0.1F * down);
			}
			this.jaw.xRot += 0.5F * up;
			for (int i = 0; i < 2; i++) {
				this.thigh[i].xRot -= 0.5F * down;
				this.shin[i].xRot += 0.7F * down;
			}
		} else if (s.action == RunOnEntity.SWIPE) {
			float back = bump(t, 0, 6, 10), through = bump(t, 7, 11, RunOnEntity.SWIPE_TICKS);
			this.torso.yRot += -0.7F * back + 0.95F * through;
			this.arm[0].xRot = Mth.lerp(Math.max(back, through), this.arm[0].xRot, -1.35F);
			this.arm[0].yRot = 1.1F * back - 1.2F * through;
			this.fore[0].xRot = Mth.lerp(through, this.fore[0].xRot, -0.15F);
		} else if (s.action == RunOnEntity.ROAR) {
			float r = Mth.clamp(t / 9, 0, 1) * Mth.clamp((RunOnEntity.ROAR_TICKS - t) / 10, 0, 1), shake = Mth.sin(age * 2.7F) * 0.03F * r;
			this.torso.xRot += -0.42F * r;
			this.head.xRot += -0.5F * r + shake;
			this.head.zRot = shake;
			this.jaw.xRot += 0.75F * r;
			for (int i = 0; i < 4; i++) {
				float side = i % 2 == 0 ? 1 : -1;
				this.arm[i].zRot += side * 0.85F * r;
				this.arm[i].xRot += (i < 2 ? -0.4F : 0.3F) * r;
				this.fore[i].xRot -= 0.5F * r;
			}
		}

		float b = s.breaking;
		if (b > 0) {
			float j = b * 0.22F, e = b * b;
			this.torso.xRot += -0.55F * Mth.clamp(b * 5, 0, 1) + Mth.sin(age * 3.1F) * j * 0.3F;
			this.head.xRot = -0.7F * Mth.clamp(b * 4, 0, 1) + Mth.sin(age * 4.3F) * j;
			this.jaw.xRot = 0.8F;
			this.hips.y += 6 * Mth.clamp(b * 3, 0, 1);
			// no longer held together by grammar
			this.head.y -= 16 * e;
			this.head.z -= 6 * e;
			for (int i = 0; i < 4; i++) {
				float side = i % 2 == 0 ? -1 : 1;
				this.arm[i].x += side * 15 * e;
				this.arm[i].y -= (i < 2 ? 10 : -4) * e;
				this.arm[i].zRot = -side * (0.5F + 0.7F * b) + Mth.sin(age * 3.7F + i) * j;
				this.arm[i].xRot = Mth.sin(age * 2.9F + i * 2) * j - 0.3F;
				this.fore[i].y += 9 * e;
				this.fore[i].xRot = -0.3F + Mth.sin(age * 4.1F + i) * j;
			}
			this.torso.y -= 7 * e;
			for (int i = 0; i < 2; i++) {
				this.thigh[i].xRot = -0.5F + i * 0.3F;
				this.shin[i].xRot = 0.9F;
			}
			for (int i = 0; i < QUILLS; i++) this.quill[i].y -= 26 * e * e;
		}
	}
}
