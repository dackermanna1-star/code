package net.alicemod.dialogue;

import java.util.List;
import net.alicemod.speech.SpeechScript;
import org.jspecify.annotations.Nullable;

/** What she is going to say, and what can be said back. {@code awaiting} is the fact she just asked for. */
public record Response(String topic, SpeechScript script, List<Offer> offers, List<Effect> effects, @Nullable String awaiting, @Nullable String next) {
}
