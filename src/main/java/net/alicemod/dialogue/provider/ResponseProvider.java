package net.alicemod.dialogue.provider;

import java.util.Optional;
import java.util.concurrent.CompletionStage;

/**
 * Something that can answer what a player typed. Alice ships with one that works offline
 * ({@link net.alicemod.dialogue.understanding.TextUnderstanding}). Another mod can add its own, for instance one backed by a language
 * model, under the Fabric entrypoint {@code alice:response_provider}.
 *
 * <p>Providers are asked from the highest priority down until one answers. Work that takes time has
 * to happen off the server thread; an answer that fails or is late falls through to the next
 * provider, so the offline one always has the last word.
 */
public interface ResponseProvider {
	/** Name used in the config file to switch this provider off. */
	String id();

	/** The built-in provider is 0. */
	default int priority() {
		return 100;
	}

	/** Called on the server thread; should return at once. */
	CompletionStage<Optional<ResponseReply>> respond(ResponseRequest request);
}
