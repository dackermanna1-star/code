package net.alicemod.dialogue.understanding;

import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * What she made of a typed message.
 *
 * @param topic what to answer with
 * @param variables extra facts for the answer, such as captured words
 * @param saveAs fact under which {@code saved} should be remembered, or null
 * @param statement whether the message is worth quoting back later
 * @param confident false when this is only a best guess
 */
public record Interpretation(
	String topic, Map<String, String> variables, @Nullable String saveAs, @Nullable String saved, boolean statement, Sentiment sentiment, boolean confident
) {
}
