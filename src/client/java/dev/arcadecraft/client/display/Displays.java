package dev.arcadecraft.client.display;

import dev.arcadecraft.block.entity.MachineBlockEntity;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.function.Supplier;
import net.minecraft.util.Util;

/** Owns the display textures of all machines in view and frees them once a machine is out of sight. */
public final class Displays {
	private static final long IDLE_MILLIS = 5000;
	private static final Map<MachineBlockEntity, MachineDisplay<?>> DISPLAYS = new IdentityHashMap<>();

	private Displays() {
	}

	public static <D extends MachineDisplay<?>> D get(MachineBlockEntity machine, Class<D> type, Supplier<D> factory) {
		return type.cast(DISPLAYS.computeIfAbsent(machine, key -> factory.get()));
	}

	public static void tick() {
		long now = Util.getMillis();
		DISPLAYS.entrySet().removeIf(entry -> {
			boolean unused = entry.getKey().isRemoved() || now - entry.getValue().lastUsed() > IDLE_MILLIS;
			if (unused) {
				entry.getValue().close();
			}
			return unused;
		});
	}

	public static void clear() {
		DISPLAYS.values().forEach(MachineDisplay::close);
		DISPLAYS.clear();
	}
}
