package dev.fullstop.client.anim;

import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.util.Mth;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * Turns a flat array of joint angles into a posed player model. The vanilla model has no spine: arms and head float
 * beside the body. Here the torso bends and twists from the hips and carries shoulders and neck with it, which is what
 * lets a punch start in the feet.
 */
public final class Rig {
	/** Channel indices. Angles in degrees, offsets in pixels. */
	public static final int ROOT_Y = 0, ROOT_Z = 1, PITCH = 2, YAW = 3, ROLL = 4, TORSO = 5, RA = 8, LA = 11, RL = 14, LL = 17, HEAD = 20, AIM = 23, W = 24, SIZE = 25;

	private static final Vector3f HIP = new Vector3f(0, 12, 0);

	private Rig() {
	}

	public static float[] mirror(float[] p) {
		float[] m = p.clone();
		for (int i = 0; i < 3; i++) {
			float s = i == 0 ? 1 : -1;
			m[TORSO + i] = p[TORSO + i] * s;
			m[HEAD + i] = p[HEAD + i] * s;
			m[RA + i] = p[LA + i] * s;
			m[LA + i] = p[RA + i] * s;
			m[RL + i] = p[LL + i] * s;
			m[LL + i] = p[RL + i] * s;
		}
		m[YAW] = -p[YAW];
		m[ROLL] = -p[ROLL];
		return m;
	}

	private static Quaternionf euler(float x, float y, float z) {
		return new Quaternionf().rotationZYX(z * Mth.DEG_TO_RAD, y * Mth.DEG_TO_RAD, x * Mth.DEG_TO_RAD);
	}

	private static Quaternionf of(ModelPart p) {
		return new Quaternionf().rotationZYX(p.zRot, p.yRot, p.xRot);
	}

	private static void set(ModelPart part, Vector3f pos, Quaternionf rot, float w) {
		Quaternionf q = of(part).slerp(rot, w);
		Vector3f e = q.getEulerAnglesZYX(new Vector3f());
		part.setRotation(e.x, e.y, e.z);
		part.setPos(Mth.lerp(w, part.x, pos.x), Mth.lerp(w, part.y, pos.y), Mth.lerp(w, part.z, pos.z));
	}

	/** @param pitch look pitch in degrees, for aimed poses */
	public static void apply(PlayerModel m, float[] p, float pitch) {
		float w = Mth.clamp(p[W], 0, 1);
		if (w <= 0.001F) return;
		float aim = p[AIM] * pitch;
		Quaternionf torso = euler(p[TORSO] + aim * 0.35F, p[TORSO + 1], p[TORSO + 2]);
		Quaternionf aimed = euler(aim * 0.65F, 0, 0);

		set(m.body, joint(torso, 0, 0, 0), torso, w);
		// arms ride on the torso, but an aimed arm must still point where the hero is looking
		Quaternionf pre = aimed.mul(torso, new Quaternionf());
		set(m.rightArm, joint(torso, -5, 2, 0), new Quaternionf(pre).mul(euler(p[RA], p[RA + 1], p[RA + 2])), w);
		set(m.leftArm, joint(torso, 5, 2, 0), new Quaternionf(pre).mul(euler(p[LA], p[LA + 1], p[LA + 2])), w);
		set(m.rightLeg, new Vector3f(-1.9F, 12, 0), euler(p[RL], p[RL + 1], p[RL + 2]), w);
		set(m.leftLeg, new Vector3f(1.9F, 12, 0), euler(p[LL], p[LL + 1], p[LL + 2]), w);
		Quaternionf head = of(m.head).mul(euler(p[HEAD], p[HEAD + 1], p[HEAD + 2]));
		set(m.head, joint(torso, 0, 0, 0), head, w);

		// whole-body motion about the centre of mass
		Quaternionf root = euler(p[PITCH] * w, p[YAW] * w, p[ROLL] * w);
		Vector3f c = root.transform(new Vector3f(HIP)).negate().add(HIP);
		ModelPart r = m.root();
		Vector3f e = root.getEulerAnglesZYX(new Vector3f());
		r.setRotation(e.x, e.y, e.z);
		r.setPos(c.x, c.y + p[ROOT_Y] * w, c.z + p[ROOT_Z] * w);
	}

	private static Vector3f joint(Quaternionf torso, float x, float y, float z) {
		return torso.transform(new Vector3f(x, y, z).sub(HIP)).add(HIP);
	}
}
