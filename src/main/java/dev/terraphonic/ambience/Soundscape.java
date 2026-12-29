package dev.terraphonic.ambience;

import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.openal.AcousticEngine;
import dev.terraphonic.sound.Mixer;
import net.minecraft.client.Minecraft;
import net.minecraft.world.phys.Vec3;

import java.util.List;

/** Conducts the ambience systems and passes on events that concern more than one of them. */
public final class Soundscape {
	private final Mixer mixer;
	private final AcousticEngine engine;
	private final Surroundings world = new Surroundings();
	private final ThunderSystem thunder;
	private final InsectSystem insects;
	private final WildlifeSystem wildlife;
	private final List<SoundscapeSystem> systems;
	private Object level;
	private boolean silent = true;

	public Soundscape(Mixer mixer, AcousticEngine engine) {
		this.mixer = mixer;
		this.engine = engine;
		thunder = new ThunderSystem(mixer);
		insects = new InsectSystem(mixer);
		wildlife = new WildlifeSystem(mixer);
		systems = List.of(new WindSystem(mixer), new RainSystem(mixer), thunder, new WaterSystem(mixer), new FireSystem(mixer), insects, wildlife,
				new CaveSystem(mixer), new DripSystem(mixer), new StructureSystem(mixer));
	}

	public Surroundings surroundings() {
		return world;
	}

	public WildlifeSystem wildlife() {
		return wildlife;
	}

	public void tick(Minecraft client, TerraphonicConfig config, Vec3 ear) {
		if (client.level != level) {
			level = client.level;
			reset();
		}
		if (client.level == null || client.player == null || !config.enabled) {
			if (!silent) {
				reset();
			}
			return;
		}
		silent = false;
		world.update(client, engine, config, ear);
		for (SoundscapeSystem system : systems) {
			system.tick(world);
		}
	}

	public void lightning(Vec3 at) {
		thunder.strike(at);
	}

	/** Something loud happened: animals within {@code radius} fall silent for about {@code ticks}. */
	public void startle(double x, double y, double z, double radius, int ticks) {
		if (world.config == null || !world.config.wildlifeReacts) {
			return;
		}
		wildlife.startle(x, y, z, radius, world.distanceTo(x, y, z) < radius ? world.tick + ticks : 0);
		insects.startle(x, y, z, radius, world.tick + ticks / 2, world);
	}

	public void blast(double x, double y, double z, double distance) {
		startle(x, y, z, 90, 900);
		if (world.config != null && world.config.blastDeafening && distance < 14) {
			engine.deafen((float) (1 - distance / 14));
		}
	}

	/** Also called when the sound engine restarts, which has already stopped every voice. */
	public void reset() {
		systems.forEach(SoundscapeSystem::reset);
		mixer.clear();
		world.reset();
		silent = true;
	}
}
