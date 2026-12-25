package net.alicemod.dialogue.provider;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * An answer. Either {@code speech}, in the same markup the dialogue files use (face and gesture tags such
 * as {@code [happy]} and {@code [*nod]} are welcome), or {@code topic}, the id of a written topic to answer from.
 *
 * @param suggestions things the player might say next; they become buttons
 */
public record ResponseReply(@Nullable String speech, @Nullable String topic, List<String> suggestions) {
	public static ResponseReply speech(String markup, String... suggestions) {
		return new ResponseReply(markup, null, List.of(suggestions));
	}

	public static ResponseReply topic(String topic) {
		return new ResponseReply(null, topic, List.of());
	}
}
