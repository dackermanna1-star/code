package net.alicemod.dialogue;

import java.io.IOException;
import java.io.Reader;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.alicemod.AliceMod;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimplePreparableReloadListener;
import net.minecraft.util.profiling.ProfilerFiller;
import org.apache.commons.io.IOUtils;

/** Loads every dialogue file from every data pack, so packs can add to what she has to say. */
public final class DialogueLoader extends SimplePreparableReloadListener<DialogueLibrary> {
	@Override
	protected DialogueLibrary prepare(ResourceManager resources, ProfilerFiller profiler) {
		ScriptParser parser = new ScriptParser();
		Map<Identifier, Resource> files = new TreeMap<>(resources.listResources("alice/dialogue", id -> id.getPath().endsWith(".txt")));
		files.forEach((id, resource) -> {
			try (Reader reader = resource.openAsReader()) {
				parser.read(id.toString(), IOUtils.toString(reader));
			} catch (IOException e) {
				AliceMod.LOGGER.error("Could not read dialogue file {}", id, e);
			}
		});
		return parser.build();
	}

	@Override
	protected void apply(DialogueLibrary library, ResourceManager resources, ProfilerFiller profiler) {
		List<String> problems = library.validate();
		problems.forEach(problem -> AliceMod.LOGGER.warn("Dialogue: {}", problem));
		DialogueLibrary.install(library);
		AliceMod.LOGGER.info("Loaded {} lines on {} topics and {} intents", library.lineCount(), library.topics().size(), library.intents().size());
	}
}
