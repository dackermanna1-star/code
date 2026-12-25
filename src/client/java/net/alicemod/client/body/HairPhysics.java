package net.alicemod.client.body;

import net.alicemod.client.rig.HairMesh;
import net.minecraft.util.Mth;

/** Springs that let hair and skirt lag behind her movement and settle afterwards. */
public final class HairPhysics {
	/** Per group: stiffness (rad/s), damping ratio, how strongly motion pushes it. */
	private static final float[][] GROUPS = {{17.0f, 0.5f, 0.1f}, {12.0f, 0.32f, 0.55f}, {9.5f, 0.35f, 0.7f}, {11.0f, 0.28f, 0.6f}};
	private static final int SKIRT = 4;

	private final float[] x = new float[5];
	private final float[] z = new float[5];
	private final float[] vx = new float[5];
	private final float[] vz = new float[5];

	/**
	 * @param forward forward speed, blocks per second
	 * @param sideways speed towards her left
	 * @param turn head turn rate, degrees per second, positive to her right
	 * @param bounce vertical impulse from footsteps
	 */
	public void update(float dt, float forward, float sideways, float turn, float bounce) {
		int steps = Math.max(1, Mth.ceil(dt / 0.02f));
		float h = dt / steps;
		for (int g = 0; g < 5; g++) {
			boolean skirt = g == SKIRT;
			float stiffness = skirt ? 13.0f : GROUPS[g][0];
			float damping = skirt ? 0.45f : GROUPS[g][1];
			float push = skirt ? 0.16f : GROUPS[g][2];
			float goalX = Mth.clamp(-sideways * push + (skirt ? 0.0f : turn * push * 0.012f), -3.2f, 3.2f);
			float goalZ = Mth.clamp(-forward * push + bounce * push, -4.5f, 2.5f);
			for (int s = 0; s < steps; s++) {
				this.vx[g] += (stiffness * stiffness * (goalX - this.x[g]) - 2.0f * damping * stiffness * this.vx[g]) * h;
				this.vz[g] += (stiffness * stiffness * (goalZ - this.z[g]) - 2.0f * damping * stiffness * this.vz[g]) * h;
				this.x[g] += this.vx[g] * h;
				this.z[g] += this.vz[g] * h;
			}
		}
	}

	public void write(HairMesh.Sway sway) {
		System.arraycopy(this.x, 0, sway.x, 0, 4);
		System.arraycopy(this.z, 0, sway.z, 0, 4);
	}

	public float skirtX() {
		return this.x[SKIRT];
	}

	public float skirtZ() {
		return this.z[SKIRT];
	}
}
