package net.alicemod.client.rig;

import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * Bone matrices for one frame. Space: Y up from the feet, +Z is where she faces, +X is her left,
 * one unit is a sixteenth of a block (before the final model scale).
 */
public final class Skeleton {
	public static final Vector3f SPINE_PIVOT = new Vector3f(0.0f, 3.5f, 0.0f);
	public static final Vector3f ELBOW_PIVOT = new Vector3f(0.0f, -5.2f, 0.0f);
	public static final Vector3f KNEE_PIVOT = new Vector3f(0.0f, -6.0f, 0.0f);
	private static final float HIP_HEIGHT = 12.0f;
	private static final float NECK_HEIGHT = 8.5f;

	public final Matrix4f pelvis = new Matrix4f();
	public final Matrix4f chest = new Matrix4f();
	public final Matrix4f head = new Matrix4f();
	/** Where the head would be if the neck were straight; long hair drapes towards this. */
	public final Matrix4f headRest = new Matrix4f();
	public final Quaternionf spine = new Quaternionf();
	public final Limb rightArm = new Limb();
	public final Limb leftArm = new Limb();
	public final Limb rightLeg = new Limb();
	public final Limb leftLeg = new Limb();
	public float rightLegSwing;
	public float leftLegSwing;

	public void compute(PoseBuffer p) {
		this.pelvis.translation(p.get(Channel.ROOT_X), p.get(Channel.ROOT_Y), p.get(Channel.ROOT_Z))
			.rotateY(-rad(p.get(Channel.ROOT_YAW)))
			.rotateX(rad(p.get(Channel.ROOT_PITCH)))
			.translate(0.0f, HIP_HEIGHT, 0.0f)
			.rotateY(-rad(p.get(Channel.HIP_YAW)))
			.rotateX(rad(p.get(Channel.HIP_PITCH)))
			.rotateZ(rad(p.get(Channel.HIP_ROLL)));

		this.spine.identity()
			.rotateY(-rad(p.get(Channel.SPINE_YAW)))
			.rotateX(rad(p.get(Channel.SPINE_PITCH)))
			.rotateZ(rad(p.get(Channel.SPINE_ROLL)));
		this.pelvis.translate(SPINE_PIVOT, this.chest).rotate(this.spine);

		this.chest.translate(0.0f, NECK_HEIGHT + 0.6f, 0.0f, this.headRest);
		this.chest.translate(0.0f, NECK_HEIGHT, 0.0f, this.head)
			.rotateY(-rad(p.get(Channel.HEAD_YAW)))
			.rotateX(rad(p.get(Channel.HEAD_PITCH)))
			.rotateZ(rad(p.get(Channel.HEAD_ROLL)))
			.translate(0.0f, 0.6f, 0.0f);

		this.arm(this.rightArm, p, -1.0f, Channel.SHRUG_R, Channel.ARM_R_SWING, Channel.ARM_R_OUT, Channel.ARM_R_TWIST, Channel.ELBOW_R, Channel.WRIST_R, Channel.WRIST_R_ROLL);
		this.arm(this.leftArm, p, 1.0f, Channel.SHRUG_L, Channel.ARM_L_SWING, Channel.ARM_L_OUT, Channel.ARM_L_TWIST, Channel.ELBOW_L, Channel.WRIST_L, Channel.WRIST_L_ROLL);
		this.leg(this.rightLeg, p, -1.0f, Channel.LEG_R_SWING, Channel.LEG_R_OUT, Channel.LEG_R_TWIST, Channel.KNEE_R, Channel.FOOT_R);
		this.leg(this.leftLeg, p, 1.0f, Channel.LEG_L_SWING, Channel.LEG_L_OUT, Channel.LEG_L_TWIST, Channel.KNEE_L, Channel.FOOT_L);
		this.rightLegSwing = p.get(Channel.LEG_R_SWING);
		this.leftLegSwing = p.get(Channel.LEG_L_SWING);
	}

	private void arm(
		Limb limb, PoseBuffer p, float side, Channel shrug, Channel swing, Channel out, Channel twist, Channel elbow, Channel wrist, Channel roll
	) {
		float lift = p.get(shrug);
		this.chest.translate(side * (5.05f - Math.abs(lift) * 0.12f), 7.0f + lift, 0.05f, limb.upper)
			.rotateX(-rad(p.get(swing)))
			.rotateZ(side * rad(p.get(out)))
			.rotateY(-side * rad(p.get(twist)));
		limb.joint.rotationX(-rad(p.get(elbow)));
		limb.upper.translate(ELBOW_PIVOT, limb.lower).rotate(limb.joint);
		limb.lower.translate(0.0f, -4.6f, 0.0f, limb.end)
			.rotateX(-rad(p.get(wrist)))
			.rotateZ(-side * rad(p.get(roll)));
	}

	private void leg(Limb limb, PoseBuffer p, float side, Channel swing, Channel out, Channel twist, Channel knee, Channel foot) {
		this.pelvis.translate(side * 1.9f, 0.0f, 0.0f, limb.upper)
			.rotateX(-rad(p.get(swing)))
			.rotateZ(side * rad(p.get(out)))
			.rotateY(side * rad(p.get(twist)));
		limb.joint.rotationX(rad(p.get(knee)));
		limb.upper.translate(KNEE_PIVOT, limb.lower).rotate(limb.joint);
		limb.lower.translate(0.0f, -4.9f, 0.0f, limb.end).rotateX(-rad(p.get(foot)));
	}

	private static float rad(float degrees) {
		return degrees * (float) (Math.PI / 180.0);
	}

	/** Upper bone, lower bone and the joint rotation between them, plus the hand or foot. */
	public static final class Limb {
		public final Matrix4f upper = new Matrix4f();
		public final Matrix4f lower = new Matrix4f();
		public final Matrix4f end = new Matrix4f();
		public final Quaternionf joint = new Quaternionf();
	}
}
