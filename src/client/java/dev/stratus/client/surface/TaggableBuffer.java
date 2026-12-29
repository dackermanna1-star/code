package dev.stratus.client.surface;

import org.jspecify.annotations.Nullable;

/** Implemented by {@code BufferBuilder}; only builders that belong to a chunk section get a tagger. */
public interface TaggableBuffer {
	void stratus$setTagger(@Nullable SectionTagger tagger);
}
