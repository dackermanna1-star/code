package dev.hearthwild.worldgen.build;

import java.util.List;

/** A written record left behind in a building. */
public record Journal(String title, String author, List<String> pages) {
	static Journal of(String title, String author, String... pages) {
		return new Journal(title, author, List.of(pages));
	}
}
