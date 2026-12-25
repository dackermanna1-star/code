package net.alicemod.dialogue.provider;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.TimeUnit;
import net.alicemod.AliceMod;
import net.alicemod.speech.SpeechScript;
import net.fabricmc.loader.api.FabricLoader;

/** The providers installed besides the built-in one, asked in order of priority. */
public final class ResponseProviders {
	private static final long TIMEOUT_SECONDS = 12;
	private static final List<ResponseProvider> EXTERNAL = new ArrayList<>();

	private ResponseProviders() {
	}

	public static void discover() {
		FabricLoader.getInstance().getEntrypointContainers("alice:response_provider", ResponseProvider.class).forEach(container -> {
			try {
				register(container.getEntrypoint());
			} catch (RuntimeException e) {
				AliceMod.LOGGER.error("Response provider from {} could not be loaded", container.getProvider().getMetadata().getId(), e);
			}
		});
	}

	public static void register(ResponseProvider provider) {
		EXTERNAL.add(provider);
		EXTERNAL.sort(Comparator.comparingInt(ResponseProvider::priority).reversed());
		AliceMod.LOGGER.info("Response provider {} installed", provider.id());
	}

	public static boolean hasExternal(Set<String> disabled) {
		return EXTERNAL.stream().anyMatch(p -> !disabled.contains(p.id()));
	}

	/** Completes with an empty result if every external provider passes, fails or is too slow. */
	public static CompletableFuture<Optional<ResponseReply>> ask(ResponseRequest request, Set<String> disabled) {
		CompletableFuture<Optional<ResponseReply>> chain = CompletableFuture.completedFuture(Optional.empty());
		for (ResponseProvider provider : List.copyOf(EXTERNAL)) {
			if (!disabled.contains(provider.id())) {
				chain = chain.thenCompose(earlier -> earlier.isPresent() ? CompletableFuture.completedFuture(earlier) : ask(provider, request));
			}
		}
		return chain;
	}

	private static CompletableFuture<Optional<ResponseReply>> ask(ResponseProvider provider, ResponseRequest request) {
		CompletionStage<Optional<ResponseReply>> answer;
		try {
			answer = provider.respond(request);
		} catch (RuntimeException e) {
			answer = CompletableFuture.failedFuture(e);
		}
		return answer.toCompletableFuture().copy().orTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS).handle((reply, error) -> {
			if (error != null) {
				AliceMod.LOGGER.warn("Response provider {} gave no answer: {}", provider.id(), error.toString());
				return Optional.<ResponseReply>empty();
			}
			return reply.filter(r -> r.topic() != null || r.speech() != null && !r.speech().isBlank() && r.speech().length() <= SpeechScript.MAX_LENGTH);
		});
	}
}
