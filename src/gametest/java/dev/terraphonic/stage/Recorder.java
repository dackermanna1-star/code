package dev.terraphonic.stage;

import com.google.gson.GsonBuilder;
import dev.terraphonic.Terraphonic;
import dev.terraphonic.client.AcousticsOverlay;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Marks sections of the WAV file that OpenAL Soft is writing while the test runs. The file grows in
 * real time, so its length is the most reliable clock for what was audible when.
 */
final class Recorder {
	private record Segment(String name, long start, long end, int ticks, double tickMillis, List<String> state) {
	}

	private final Path wave = System.getProperty("terraphonic.wave") == null ? null : Path.of(System.getProperty("terraphonic.wave"));
	private final List<Segment> segments = new ArrayList<>();
	private final ClientGameTestContext context;

	Recorder(ClientGameTestContext context) {
		this.context = context;
	}

	/** Lets the scene run and remembers which bytes of the recording belong to it. */
	void record(String name, int ticks) {
		record(name, ticks, () -> {
		});
	}

	void record(String name, int ticks, Runnable action) {
		long start = length();
		long began = System.nanoTime();
		action.run();
		context.waitTicks(ticks);
		double millis = (System.nanoTime() - began) / 1e6 / Math.max(1, ticks);
		List<String> state = context.computeOnClient(client -> AcousticsOverlay.lines());
		segments.add(new Segment(name, start, length(), ticks, millis, state));
		Terraphonic.LOGGER.info("[stage] {} ({} ms per tick)\n  {}", name, Math.round(millis), String.join("\n  ", state));
	}

	private long length() {
		try {
			return wave == null || !Files.exists(wave) ? 0 : Files.size(wave);
		} catch (IOException e) {
			return 0;
		}
	}

	void save(String file) {
		if (wave == null) {
			return;
		}
		try {
			Files.writeString(wave.resolveSibling(file), new GsonBuilder().setPrettyPrinting().create().toJson(segments));
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
	}
}
