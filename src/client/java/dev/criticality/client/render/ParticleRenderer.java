package dev.criticality.client.render;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;
import dev.criticality.client.sim.ClientDetonation;
import dev.criticality.client.sim.CloudState;
import dev.criticality.client.sim.FireTracker;
import dev.criticality.detonation.ShockFront;
import java.util.List;
import net.minecraft.world.phys.Vec3;

/** Prepares the uniform blocks and draws of the GPU-evaluated particles, see {@code particles.glsl}. */
final class ParticleRenderer {
	private static final int HEADER = DetonationUniforms.FLOATS;
	private static final int FLOATS = HEADER + 6 * 4 + FireTracker.CAPACITY * 4;
	private static final int PUFFS = 12;
	private static final int LICKS = 4;
	private static final int TRAIL = 26;
	/** Seconds for which the blast wind carries visible dust past the camera. */
	private static final float GUST_SECONDS = 5.0F;

	/** One draw call. */
	record Draw(GpuBufferSlice uniforms, int sprites) {
		void run(RenderPass pass) {
			RenderSystem.AutoStorageIndexBuffer quads = RenderSystem.getSequentialBuffer(VertexFormat.Mode.QUADS);
			GpuBuffer indices = quads.getBuffer(sprites * 6);
			pass.setIndexBuffer(indices, quads.type());
			pass.setUniform("CriticalityParticles", uniforms);
			pass.drawIndexed(0, 0, sprites * 6, 1);
		}
	}

	private final float[] block = new float[FLOATS];

	/** Fills everything the kinds have in common. {@code detonation} already holds the packed detonation block. */
	void begin(ClientDetonation d, float[] detonation, int offset, Vec3 camera, CanopyMap canopy, float partialTick) {
		System.arraycopy(detonation, offset, block, 0, HEADER);
		put(1, d.size.fireballRadius(), d.size.blastRadius(), d.size.fireballSeconds(), d.info.burstHeight());
		// Ground level wind is far weaker than the wind at cap height, but it has to be visible at the scale of a fire.
		float wind = 1.6F;
		put(2, d.info.windX() * wind, 0.0F, d.info.windZ() * wind, d.sinceShock(camera, partialTick));
		double ax = camera.x - d.info.groundZero().x;
		double az = camera.z - d.info.groundZero().z;
		double away = Math.max(Math.sqrt(ax * ax + az * az), 1.0);
		float overpressure = d.profile.blast().distortion() * ShockFront.overpressure((float) camera.distanceTo(d.info.burstPoint()), d.size.blastRadius());
		put(3, (float) (ax / away), (float) (az / away), Math.min(9.0F + 26.0F * overpressure, 48.0F), 0.0F);
		float ashAge = Math.max(d.seconds(partialTick) - d.size.riseSeconds() * 0.7F, 0.0F);
		// Multiples of the particle boxes keep the wrap seamless and the numbers small.
		put(4, wrap(camera.x, 440.0), wrap(camera.y, 182.0), wrap(camera.z, 440.0), ashAge);
		put(5, (float) (canopy.originX - camera.x), (float) (canopy.originY - camera.y), (float) (canopy.originZ - camera.z), CanopyMap.SIZE);

		List<FireTracker.Fire> fires = d.fires.fires();
		int count = Math.min(fires.size(), FireTracker.CAPACITY);
		block[HEADER + 3 * 4 + 3] = count;
		for (int i = 0; i < count; i++) {
			FireTracker.Fire f = fires.get(i);
			put(6 + i, (float) (f.pos.getX() + 0.5 - d.info.groundZero().x), (float) (f.pos.getY() - d.info.groundZero().y),
					(float) (f.pos.getZ() + 0.5 - d.info.groundZero().z), f.strength);
		}
	}

	/** Soft sprites for the volumetric layer, split into the half behind ({@code side} -1) and in front (1) of the cloud. */
	void plumes(ClientDetonation d, UniformArena arena, QualityPreset quality, ClientConfig config, float side, List<Draw> out) {
		int fires = Math.min(d.fires.fires().size(), FireTracker.CAPACITY);
		if (config.fireSmoke && fires > 0) {
			add(arena, 0, fires * PUFFS, config.smokeDensity, side, out);
			add(arena, 1, fires * LICKS, 1.0F, side, out);
		}
		// Only surface and low air bursts throw burning debris.
		if (config.debris && craterContact(d) > 0.05F && d.seconds(1.0F) < 40.0F) {
			add(arena, 2, Math.round(22 * Math.min(quality.particles(), 1.0F)) * TRAIL, craterContact(d), side, out);
		}
	}

	/** Crisp particles for the full resolution image. */
	void motes(ClientDetonation d, CloudState s, UniformArena arena, QualityPreset quality, ClientConfig config, Vec3 camera, float partialTick, List<Draw> out) {
		float density = quality.particles();
		if (density <= 0.0F) {
			return;
		}
		float t = d.seconds(partialTick);
		float contact = craterContact(d);
		if (config.debris && contact > 0.05F && t < 60.0F) {
			add(arena, 0, Math.round(1400 * density * contact), 1.0F, 0.0F, out);
		}
		boolean fires = config.fireSmoke && !d.fires.fires().isEmpty();
		if (s.temperature > 0.18F || fires) {
			add(arena, 1, Math.round(1500 * density), 1.0F, 0.0F, out);
		}
		float ash = config.fallingAsh ? d.ash(camera, partialTick) : 0.0F;
		if (ash > 0.02F) {
			add(arena, 2, Math.round(2600 * density * Math.min(ash * 1.4F, 1.0F)), Math.min(ash * 2.5F, 1.0F), 0.0F, out);
		}
		float sinceShock = d.sinceShock(camera, partialTick);
		if (sinceShock > 0.0F && sinceShock < GUST_SECONDS && camera.distanceTo(d.info.burstPoint()) < d.size.blastRadius() * 2.2F) {
			add(arena, 3, Math.round(1700 * density), 0.35F + 0.65F * d.environment.dustiness, 0.0F, out);
		}
	}

	private static float craterContact(ClientDetonation d) {
		return 1.0F - Math.clamp(d.info.burstHeight() / (d.size.fireballRadius() * 1.8F), 0.0F, 1.0F);
	}

	private void add(UniformArena arena, int kind, int sprites, float opacity, float side, List<Draw> out) {
		if (sprites > 0) {
			put(0, kind, sprites, opacity, side);
			out.add(new Draw(arena.add(block, FLOATS), sprites));
		}
	}

	private void put(int index, float x, float y, float z, float w) {
		int i = HEADER + index * 4;
		block[i] = x;
		block[i + 1] = y;
		block[i + 2] = z;
		block[i + 3] = w;
	}

	private static float wrap(double value, double period) {
		return (float) (value - Math.floor(value / period) * period);
	}
}
