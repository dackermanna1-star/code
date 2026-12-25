package net.alicemod.dialogue.understanding;

import java.util.Locale;
import java.util.Map;

/** Brings typed text into one plain form: lower case, no punctuation, no contractions. */
public final class TextNormalizer {
	private static final Map<String, String> WORDS = Map.ofEntries(
		Map.entry("i'm", "i am"), Map.entry("im", "i am"), Map.entry("i've", "i have"), Map.entry("ive", "i have"), Map.entry("i'll", "i will"), Map.entry("i'd", "i would"),
		Map.entry("you're", "you are"), Map.entry("youre", "you are"), Map.entry("you've", "you have"), Map.entry("you'll", "you will"), Map.entry("you'd", "you would"),
		Map.entry("we're", "we are"), Map.entry("we've", "we have"), Map.entry("we'll", "we will"), Map.entry("they're", "they are"), Map.entry("he's", "he is"), Map.entry("she's", "she is"),
		Map.entry("what's", "what is"), Map.entry("whats", "what is"), Map.entry("where's", "where is"), Map.entry("wheres", "where is"), Map.entry("who's", "who is"), Map.entry("whos", "who is"),
		Map.entry("how's", "how is"), Map.entry("hows", "how is"), Map.entry("when's", "when is"), Map.entry("why's", "why is"), Map.entry("there's", "there is"), Map.entry("theres", "there is"),
		Map.entry("it's", "it is"), Map.entry("that's", "that is"), Map.entry("thats", "that is"), Map.entry("let's", "let us"), Map.entry("lets", "let us"),
		Map.entry("don't", "do not"), Map.entry("dont", "do not"), Map.entry("doesn't", "does not"), Map.entry("doesnt", "does not"), Map.entry("didn't", "did not"), Map.entry("didnt", "did not"),
		Map.entry("can't", "can not"), Map.entry("cant", "can not"), Map.entry("cannot", "can not"), Map.entry("couldn't", "could not"), Map.entry("won't", "will not"), Map.entry("wont", "will not"),
		Map.entry("wouldn't", "would not"), Map.entry("shouldn't", "should not"), Map.entry("isn't", "is not"), Map.entry("isnt", "is not"), Map.entry("aren't", "are not"), Map.entry("arent", "are not"),
		Map.entry("wasn't", "was not"), Map.entry("weren't", "were not"), Map.entry("haven't", "have not"), Map.entry("havent", "have not"), Map.entry("hasn't", "has not"),
		Map.entry("u", "you"), Map.entry("ur", "your"), Map.entry("r", "are"), Map.entry("ya", "you"), Map.entry("yer", "your"), Map.entry("n", "and"), Map.entry("pls", "please"), Map.entry("plz", "please"),
		Map.entry("thx", "thanks"), Map.entry("ty", "thank you"), Map.entry("gonna", "going to"), Map.entry("wanna", "want to"), Map.entry("gotta", "have to"), Map.entry("gimme", "give me"), Map.entry("lemme", "let me"),
		Map.entry("favourite", "favorite"), Map.entry("fav", "favorite"), Map.entry("fave", "favorite"), Map.entry("colour", "color"), Map.entry("colours", "colors"), Map.entry("grey", "gray"),
		Map.entry("yeah", "yes"), Map.entry("yep", "yes"), Map.entry("yup", "yes"), Map.entry("yea", "yes"), Map.entry("ye", "yes"), Map.entry("nope", "no"), Map.entry("nah", "no"), Map.entry("idk", "i do not know"),
		Map.entry("dunno", "do not know"), Map.entry("okay", "ok"), Map.entry("k", "ok"), Map.entry("mum", "mom"), Map.entry("bc", "because"), Map.entry("cuz", "because"), Map.entry("bout", "about"), Map.entry("wdym", "what do you mean"),
		Map.entry("hru", "how are you"), Map.entry("wyd", "what are you doing"), Map.entry("wbu", "what about you"), Map.entry("hbu", "how about you"), Map.entry("ily", "i love you"), Map.entry("omw", "on my way")
	);

	private TextNormalizer() {
	}

	public static String normalize(String text) {
		String lower = text.toLowerCase(Locale.ROOT).replace('’', '\'').replaceAll("[^\\p{L}\\p{N}' ]+", " ").replaceAll("(^|\\s)'+|'+(\\s|$)", " ");
		StringBuilder out = new StringBuilder();
		for (String word : lower.trim().split("\\s+")) {
			if (word.isEmpty()) {
				continue;
			}
			out.append(out.isEmpty() ? "" : " ").append(WORDS.getOrDefault(word, word));
		}
		return out.toString();
	}

	/** Drops her name and filler that would only get in the way of recognising the rest. */
	public static String withoutAddress(String normalized) {
		String text = normalized;
		String before;
		do {
			before = text;
			text = text.replaceFirst("^(hey|hi|hello|so|well|um|uh|ok|oh|and|but|please) (?=\\S+ \\S+)", "").replaceFirst("^alice (?=\\S)", "").replaceFirst("(?<=\\S) (alice|please)$", "");
		} while (!before.equals(text));
		return text;
	}
}
