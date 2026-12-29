package dev.criticality.client.sound;

import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.sim.ClientDetonations;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;

/**
 * One recording of the mix. The mix sets the loudness itself, so Minecraft's linear distance falloff, which ends after a
 * few dozen blocks, is switched off. The direction still pans, but is raised above the horizon: a blast that fills half
 * the sky must not come out of a single speaker.
 */
final class LayeredSound extends AbstractTickableSoundInstance {
	private static final float ELEVATION = 0.55F;

	private final SoundLayer layer;
	private final Vec3 source;
	private final float base;
	private float fade = 1.0F;
	private boolean fading;

	LayeredSound(SoundEvent event, SoundLayer layer, Vec3 source, float volume, float pitch, RandomSource random) {
		super(event, layer == SoundLayer.AMBIENCE ? SoundSource.AMBIENT : SoundSource.BLOCKS, random);
		this.layer = layer;
		this.source = source;
		this.base = volume;
		this.volume = volume * layer.volume(ClientConfig.get());
		this.pitch = pitch;
		this.attenuation = SoundInstance.Attenuation.NONE;
		place();
	}

	private void place() {
		Vec3 camera = ClientDetonations.camera();
		Vec3 to = source.subtract(camera);
		double flat = Math.sqrt(to.x * to.x + to.z * to.z);
		if (flat < 1.0e-3) {
			x = camera.x;
			y = camera.y + 1.0;
			z = camera.z;
			return;
		}
		x = camera.x + to.x / flat * 4.0;
		y = camera.y + 4.0 * ELEVATION;
		z = camera.z + to.z / flat * 4.0;
	}

	void fadeOut() {
		fading = true;
	}

	@Override
	public void tick() {
		if (fading) {
			fade -= 0.05F;
			if (fade <= 0.0F) {
				stop();
				return;
			}
		}
		volume = base * fade * layer.volume(ClientConfig.get());
		place();
	}
}
