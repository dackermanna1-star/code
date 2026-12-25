package dev.crumplezone.client;

import net.minecraft.world.entity.Entity;

/** Tells other renderers how brightly headlights shine on something. */
public final class Headlights {
	private Headlights() {
	}

	public static int at(Entity entity) {
		return CarLamps.lightAt(entity.level(), entity.position().add(0, entity.getBbHeight() * 0.4, 0));
	}
}
