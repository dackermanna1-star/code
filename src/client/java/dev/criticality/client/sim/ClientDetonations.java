package dev.criticality.client.sim;

import dev.criticality.Criticality;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModRegistries;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.Holder;
import net.minecraft.world.phys.Vec3;

/** Every detonation the client currently knows about. Client thread only. */
public final class ClientDetonations {
	private final List<ClientDetonation> active = new ArrayList<>();
	private final List<ClientDetonation> view = Collections.unmodifiableList(active);
	private ClientLevel level;

	public List<ClientDetonation> active() {
		return view;
	}

	public void add(DetonationInfo info) {
		ClientLevel current = Minecraft.getInstance().level;
		if (current == null) {
			return;
		}
		follow(current);
		// Resent on respawn and dimension changes; keep the running instance so nothing restarts.
		for (ClientDetonation d : active) {
			if (d.info.id() == info.id()) {
				return;
			}
		}
		Optional<Holder.Reference<DetonationProfile>> profile = current.registryAccess().lookupOrThrow(ModRegistries.DEVICE).get(info.profile());
		if (profile.isEmpty()) {
			Criticality.LOGGER.warn("Ignoring detonation with unknown profile {}", info.profile().identifier());
			return;
		}
		active.add(new ClientDetonation(current, info, profile.get().value(), camera()));
	}

	public void tick(Minecraft minecraft) {
		follow(minecraft.level);
		if (active.isEmpty() || minecraft.isPaused()) {
			return;
		}
		ClientConfig config = ClientConfig.get();
		int fires = config.fireSmoke ? config.quality.preset.fires() : 0;
		Vec3 camera = camera();
		active.removeIf(d -> {
			d.tick(level, camera, fires);
			if (d.isOver()) {
				d.close();
				return true;
			}
			return false;
		});
	}

	/** Drops everything as soon as the player is in another level. */
	private void follow(ClientLevel current) {
		if (current != level) {
			clear();
			level = current;
		}
	}

	public void clear() {
		active.forEach(ClientDetonation::close);
		active.clear();
	}

	public static Vec3 camera() {
		return Minecraft.getInstance().gameRenderer.getMainCamera().position();
	}
}
