package dev.fullstop;

import java.util.ArrayList;
import java.util.List;

/** Tiny server-side scheduler: anything that plays out over several ticks lives here. */
public final class WorldTasks {
	@FunctionalInterface
	public interface Task {
		/** @return true while there is more to do */
		boolean tick();
	}

	private static final List<Task> TASKS = new ArrayList<>();
	private static final List<Task> INCOMING = new ArrayList<>();

	private WorldTasks() {
	}

	public static void add(Task task) {
		INCOMING.add(task);
	}

	public static void later(int ticks, Runnable run) {
		int[] left = {ticks};
		add(() -> {
			if (--left[0] > 0) return true;
			run.run();
			return false;
		});
	}

	static void tick() {
		TASKS.addAll(INCOMING);
		INCOMING.clear();
		TASKS.removeIf(t -> {
			try {
				return !t.tick();
			} catch (RuntimeException e) {
				FullStop.LOG.error("World task failed, dropping it", e);
				return true;
			}
		});
	}

	static void clear() {
		TASKS.clear();
		INCOMING.clear();
	}
}
