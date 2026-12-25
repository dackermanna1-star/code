package net.alicemod.client.rig;

import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Alice's body and clothes: static lofts placed on the {@link Skeleton}. */
public final class BodyMesh {
	private static final Loft TORSO = torso();
	private static final Loft NECK = Loft.builder(Atlas.SKIN).chamfer(0.4f).shade(0.86f)
		.ring(9.7f, 1.35f, 1.3f).ring(8.6f, 1.3f, 1.25f).ring(7.4f, 1.6f, 1.4f).build();
	private static final Loft KERCHIEF = Loft.builder(Atlas.NECKERCHIEF).chamfer(0.6f)
		.shade(0.8f).roundTop(9.15f, 2.15f, 1.9f).shade(1.0f).ring(8.3f, 2.7f, 2.2f).center(0.0f, 0.1f).ring(7.5f, 3.1f, 2.35f)
		.shade(0.85f).roundBottom(6.9f, 3.0f, 2.25f).build();
	private static final Loft KERCHIEF_TAIL = Loft.builder(Atlas.NECKERCHIEF).chamfer(0.2f)
		.center(0.0f, 2.45f).ring(7.6f, 1.5f, 0.3f).center(0.0f, 2.6f).ring(6.6f, 1.05f, 0.28f)
		.center(0.0f, 2.65f).ring(5.5f, 0.45f, 0.22f).ring(5.0f, 0.1f, 0.15f).build();
	private static final Loft PIN = box(Atlas.GOLD, 0.0f, 7.0f, 2.95f, 0.5f, 0.5f, 0.22f, 0.12f);
	private static final Loft PIN_GEM = box(Atlas.GEM, 0.0f, 7.0f, 3.15f, 0.27f, 0.27f, 0.18f, 0.1f);
	private static final Loft BELT = Loft.builder(Atlas.BELT).chamfer(0.5f)
		.weight(0.12f).roundTop(3.1f, 3.3f, 1.95f).ring(2.4f, 3.42f, 2.06f).weight(0.05f).roundBottom(1.6f, 3.52f, 2.12f).build();
	private static final Loft BUCKLE = box(Atlas.GOLD, 0.0f, 2.35f, 2.1f, 0.85f, 0.7f, 0.18f, 0.15f);
	private static final Loft BUCKLE_HOLE = box(Atlas.LEATHER, 0.0f, 2.35f, 2.2f, 0.42f, 0.33f, 0.12f, 0.05f);
	private static final Loft POUCH = box(Atlas.LEATHER, -3.9f, 0.9f, 0.9f, 0.55f, 1.05f, 0.85f, 0.25f);
	private static final Loft POUCH_FLAP = box(Atlas.LEATHER, -4.0f, 1.45f, 0.9f, 0.6f, 0.5f, 0.95f, 0.2f);
	private static final Loft POUCH_BUTTON = box(Atlas.GOLD, -4.62f, 1.15f, 0.9f, 0.1f, 0.18f, 0.18f, 0.05f);
	private static final Loft SATCHEL = box(Atlas.LEATHER, 4.55f, -0.7f, -0.7f, 0.75f, 1.6f, 1.75f, 0.3f);
	private static final Loft SATCHEL_FLAP = box(Atlas.LEATHER, 4.72f, 0.0f, -0.7f, 0.78f, 0.95f, 1.85f, 0.25f);
	private static final Loft SATCHEL_BUTTON = box(Atlas.GOLD, 5.52f, -0.7f, -0.7f, 0.1f, 0.24f, 0.24f, 0.05f);

	private static final Loft ARM = arm();
	private static final Loft SLEEVE = Loft.builder(Atlas.SLEEVE).chamfer(0.55f)
		.roundTop(1.75f, 1.55f, 1.6f).ring(0.0f, 1.68f, 1.72f).ring(-2.2f, 1.72f, 1.78f).weight(0.1f).ring(-3.9f, 1.66f, 1.74f)
		.weight(0.28f).shade(0.8f).ring(-4.55f, 1.42f, 1.5f).shade(1.0f).ring(-4.7f, 1.52f, 1.6f).weight(0.45f).ring(-5.2f, 1.52f, 1.6f)
		.shade(0.7f).roundBottom(-5.5f, 1.45f, 1.5f).build();
	private static final Loft GLOVE_CUFF = Loft.builder(Atlas.GLOVE).chamfer(0.4f).weight(1.0f)
		.roundTop(-7.3f, 1.28f, 1.32f).ring(-8.2f, 1.2f, 1.24f).ring(-9.2f, 1.1f, 1.2f).shade(0.85f).roundBottom(-9.9f, 1.05f, 1.2f).build();
	private static final Loft PALM = Loft.builder(Atlas.GLOVE).chamfer(0.3f)
		.roundTop(0.3f, 0.68f, 1.05f).ring(-0.5f, 0.72f, 1.15f).roundBottom(-1.55f, 0.66f, 1.12f).build();
	private static final Loft FINGERS = Loft.builder(Atlas.SKIN).chamfer(0.22f)
		.center(0.0f, -0.42f).ring(0.1f, 0.52f, 0.66f).weight(0.5f).ring(-0.75f, 0.5f, 0.64f).weight(1.0f).roundBottom(-1.5f, 0.45f, 0.58f).build();
	private static final Loft INDEX = Loft.builder(Atlas.SKIN).chamfer(0.16f)
		.center(0.0f, 0.68f).ring(0.1f, 0.42f, 0.36f).weight(0.5f).ring(-0.8f, 0.4f, 0.35f).weight(1.0f).roundBottom(-1.65f, 0.35f, 0.3f).build();
	private static final Loft THUMB = Loft.builder(Atlas.SKIN).chamfer(0.16f)
		.ring(0.25f, 0.36f, 0.36f).ring(-0.6f, 0.36f, 0.36f).roundBottom(-1.25f, 0.32f, 0.32f).build();
	private static final Vector3f KNUCKLES = new Vector3f(0.0f, -0.55f, 0.0f);

	private static final Loft LEG = leg();
	private static final Loft BOOT = Loft.builder(Atlas.BOOT).chamfer(0.45f)
		.weight(0.8f).roundTop(-6.5f, 1.98f, 2.05f).weight(0.95f).ring(-7.4f, 2.0f, 2.08f).weight(1.0f).shade(0.75f).ring(-7.7f, 1.72f, 1.82f)
		.shade(1.0f).ring(-9.4f, 1.62f, 1.78f).ring(-11.4f, 1.6f, 1.75f).build();
	private static final Loft FOOT = Loft.builder(Atlas.FOOT).chamfer(0.4f)
		.center(0.0f, 0.1f).roundTop(0.75f, 1.55f, 1.65f).center(0.0f, 0.65f).ring(0.0f, 1.62f, 2.3f).center(0.0f, 0.75f).ring(-0.55f, 1.7f, 2.5f)
		.shade(0.7f).roundBottom(-1.1f, 1.72f, 2.52f).build();

	private BodyMesh() {
	}

	private static Loft torso() {
		Loft.Builder b = Loft.builder(Atlas.TORSO).chamfer(0.6f);
		float[][] rings = {
			// y, half width, half depth, z offset, shade
			{11.3f, 3.95f, 1.95f, 0.0f, 1.0f},
			{9.6f, 3.88f, 2.05f, 0.1f, 1.0f},
			{8.3f, 3.8f, 2.2f, 0.28f, 1.0f},
			{7.1f, 3.6f, 2.12f, 0.24f, 0.97f},
			{5.8f, 3.25f, 1.82f, 0.05f, 0.93f},
			{4.3f, 3.02f, 1.66f, 0.0f, 0.96f},
			{2.5f, 3.25f, 1.82f, 0.0f, 1.0f},
			{0.6f, 3.55f, 2.0f, 0.0f, 0.95f},
		};
		b.weight(1.0f).roundTop(12.2f, 3.75f, 1.8f);
		for (float[] r : rings) {
			b.weight(smooth(r[0], 1.0f, 6.6f)).center(0.0f, r[3]).shade(r[4]).ring(r[0], r[1], r[2]);
		}
		return b.weight(0.0f).center(0.0f, 0.0f).shade(0.7f).roundBottom(-0.9f, 3.6f, 2.0f).build();
	}

	private static Loft arm() {
		Loft.Builder b = Loft.builder(Atlas.ARM).chamfer(0.4f).roundTop(1.3f, 1.25f, 1.25f);
		for (float y = -2.5f; y >= -7.51f; y -= 0.5f) {
			float half = 1.26f - (-y - 2.5f) * 0.035f;
			b.weight(smooth(-y, 4.1f, 6.3f)).ring(y, half, half);
		}
		return b.weight(1.0f).ring(-9.9f, 0.95f, 1.0f).build();
	}

	private static Loft leg() {
		Loft.Builder b = Loft.builder(Atlas.LEG).chamfer(0.5f).shade(0.75f).ring(0.5f, 1.86f, 1.9f).ring(-1.5f, 1.86f, 1.95f).shade(0.92f).ring(-3.6f, 1.76f, 1.88f).shade(1.0f);
		for (float y = -4.5f; y >= -7.51f; y -= 0.5f) {
			float half = 1.72f - (-y - 4.5f) * 0.07f;
			b.weight(smooth(-y, 4.8f, 7.2f)).ring(y, half, half + 0.1f);
		}
		return b.weight(1.0f).ring(-9.0f, 1.42f, 1.55f).ring(-11.3f, 1.3f, 1.45f).build();
	}

	static Loft box(Atlas.Net net, float x, float y, float z, float hw, float hh, float hd, float chamfer) {
		return Loft.builder(net).center(x, z).chamfer(chamfer).roundTop(y + hh, hw, hd).roundBottom(y - hh, hw, hd).build();
	}

	private static float smooth(float value, float from, float to) {
		float t = Math.clamp((value - from) / (to - from), 0.0f, 1.0f);
		return t * t * (3.0f - 2.0f * t);
	}

	public static void emit(MeshWriter out, Skeleton s, PoseBuffer pose) {
		float breath = pose.get(Channel.BREATH);
		Matrix4f chest = new Matrix4f(s.chest);
		TORSO.emit(out, s.pelvis, Skeleton.SPINE_PIVOT, s.spine);
		BELT.emit(out, s.pelvis, Skeleton.SPINE_PIVOT, s.spine);
		BUCKLE.emit(out, s.pelvis);
		BUCKLE_HOLE.emit(out, s.pelvis);
		POUCH.emit(out, s.pelvis);
		POUCH_FLAP.emit(out, s.pelvis);
		POUCH_BUTTON.emit(out, s.pelvis);
		SATCHEL.emit(out, s.pelvis);
		SATCHEL_FLAP.emit(out, s.pelvis);
		SATCHEL_BUTTON.emit(out, s.pelvis);
		NECK.emit(out, chest);
		Matrix4f breathing = chest.translate(0.0f, breath * 0.12f, breath * 0.08f, new Matrix4f());
		KERCHIEF.emit(out, breathing);
		KERCHIEF_TAIL.emit(out, breathing);
		PIN.emit(out, breathing);
		PIN_GEM.emit(out, breathing);

		arm(out, s.rightArm, -1.0f, pose.get(Channel.FINGERS_R), pose.get(Channel.INDEX_R), pose.get(Channel.THUMB_R));
		arm(out, s.leftArm, 1.0f, pose.get(Channel.FINGERS_L), pose.get(Channel.INDEX_L), pose.get(Channel.THUMB_L));
		leg(out, s.rightLeg);
		leg(out, s.leftLeg);
	}

	private static void arm(MeshWriter out, Skeleton.Limb limb, float side, float fingers, float index, float thumb) {
		ARM.emit(out, limb.upper, Skeleton.ELBOW_PIVOT, limb.joint);
		SLEEVE.emit(out, limb.upper, Skeleton.ELBOW_PIVOT, limb.joint);
		GLOVE_CUFF.emit(out, limb.upper, Skeleton.ELBOW_PIVOT, limb.joint);
		PALM.emit(out, limb.end);
		Matrix4f knuckles = limb.end.translate(0.0f, -1.4f, 0.0f, new Matrix4f());
		FINGERS.emit(out, knuckles.rotateZ(-side * fingers * 0.9f, new Matrix4f()), KNUCKLES, new Quaternionf().rotationZ(-side * fingers * 1.7f));
		INDEX.emit(out, knuckles.rotateZ(-side * index * 0.9f, new Matrix4f()), KNUCKLES, new Quaternionf().rotationZ(-side * index * 1.7f));
		Matrix4f thumbBase = limb.end.translate(-side * 0.25f, -0.35f, 0.95f, new Matrix4f())
			.rotateX(-(0.75f - thumb * 0.95f))
			.rotateZ(-side * Math.max(0.0f, thumb) * 0.5f);
		THUMB.emit(out, thumbBase);
	}

	private static void leg(MeshWriter out, Skeleton.Limb limb) {
		LEG.emit(out, limb.upper, Skeleton.KNEE_PIVOT, limb.joint);
		BOOT.emit(out, limb.upper, Skeleton.KNEE_PIVOT, limb.joint);
		FOOT.emit(out, limb.end);
	}
}
