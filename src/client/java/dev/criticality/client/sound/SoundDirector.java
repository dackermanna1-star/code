package dev.criticality.client.sound;

import dev.criticality.client.sim.ClientDetonation;
import dev.criticality.client.sim.ClientDetonations;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.world.phys.Vec3;

/** Keeps one {@link DetonationScore} per active detonation. */
public final class SoundDirector {
	private final Map<ClientDetonation, DetonationScore> scores = new IdentityHashMap<>();

	public void tick(Minecraft minecraft, List<ClientDetonation> active) {
		if (minecraft.isPaused()) {
			return;
		}
		scores.entrySet().removeIf(e -> {
			if (active.contains(e.getKey())) {
				return false;
			}
			e.getValue().fadeOut();
			return true;
		});
		Vec3 listener = ClientDetonations.camera();
		for (ClientDetonation d : active) {
			scores.computeIfAbsent(d, DetonationScore::new).tick(minecraft, listener);
		}
	}
}
