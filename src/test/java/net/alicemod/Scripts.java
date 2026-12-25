package net.alicemod;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import net.alicemod.dialogue.DialogueLibrary;
import net.alicemod.dialogue.ScriptParser;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;

/** The shipped dialogue, loaded the way the game does it but without starting one. */
final class Scripts {
	private static final Path FOLDER = Path.of("src/main/resources/data/alice/alice/dialogue");
	private static DialogueLibrary library;

	private Scripts() {
	}

	static synchronized DialogueLibrary load() {
		if (library == null) {
			SharedConstants.tryDetectVersion();
			Bootstrap.bootStrap();
			ScriptParser parser = new ScriptParser();
			try (Stream<Path> files = Files.list(FOLDER)) {
				for (Path file : files.sorted().toList()) {
					parser.read(file.getFileName().toString(), Files.readString(file));
				}
			} catch (IOException e) {
				throw new IllegalStateException(e);
			}
			library = parser.build();
			DialogueLibrary.install(library);
		}
		return library;
	}

	static List<Path> sources() throws IOException {
		try (Stream<Path> files = Files.walk(Path.of("src/main/java"))) {
			return files.filter(f -> f.toString().endsWith(".java")).toList();
		}
	}
}
