package net.alicemod.dialogue.understanding;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Something the player might mean, recognised by phrases and key words.
 *
 * <p>In a phrase, {@code *} skips any words, {@code (a|b c)} matches one of several, {@code word?} may be left out,
 * {@code {name}} captures what stands there, and a phrase starting with {@code =} has to be the whole message.
 */
public final class Intent {
	private static final Pattern TOKEN = Pattern.compile("\\([^)]*\\)\\??|\\S+");

	/** @param gaps names of the groups whose words say nothing about whether the phrase was recognised */
	private record Phrase(Pattern pattern, List<String> captures, List<String> gaps, boolean whole) {
	}

	public record Match(Intent intent, double score, Map<String, String> captures) {
	}

	private final String topic;
	private final Map<String, String> attributes;
	private final List<Phrase> phrases;
	private final Map<String, Double> keywords;

	private Intent(String topic, Map<String, String> attributes, List<Phrase> phrases, Map<String, Double> keywords) {
		this.topic = topic;
		this.attributes = attributes;
		this.phrases = phrases;
		this.keywords = keywords;
	}

	public String topic() {
		return this.topic;
	}

	public Map<String, String> attributes() {
		return this.attributes;
	}

	/** Scores already normalised text, or returns null when nothing fits. */
	public @Nullable Match match(String text) {
		double best = 0.0;
		Map<String, String> captures = Map.of();
		int words = text.split(" ").length;
		for (Phrase phrase : this.phrases) {
			Matcher matcher = phrase.pattern.matcher(text + " ");
			if (matcher.find()) {
				// How sure a match is depends on how many of the player's words the phrase accounts for.
				int recognised = countWords(matcher.group());
				for (String gap : phrase.gaps) {
					recognised -= countWords(matcher.group(gap));
				}
				double score = recognised + 1.5 * recognised / words + (phrase.whole ? 1.0 : 0.0);
				if (score > best) {
					best = score;
					captures = new HashMap<>();
					for (String name : phrase.captures) {
						captures.put(name, matcher.group(name).trim());
					}
				}
			}
		}
		if (!this.keywords.isEmpty()) {
			double sum = 0.0;
			String padded = " " + text + " ";
			for (Map.Entry<String, Double> keyword : this.keywords.entrySet()) {
				if (padded.contains(" " + keyword.getKey() + " ")) {
					sum += keyword.getValue();
				}
			}
			// A key word in a long message says less about what the message is about.
			sum *= words <= 6 ? 1.0 : Math.max(0.55, 1.0 - (words - 6) * 0.05);
			if (sum > best) {
				best = sum;
				captures = Map.of();
			}
		}
		if (best <= 0.0) {
			return null;
		}
		return new Match(this, best + Double.parseDouble(this.attributes.getOrDefault("bonus", "0")), captures);
	}

	private static int countWords(@Nullable String text) {
		return text == null || text.isBlank() ? 0 : text.trim().split(" ").length;
	}

	public static final class Builder {
		private final String topic;
		private final Map<String, String> attributes;
		private final List<Phrase> phrases = new ArrayList<>();
		private final Map<String, Double> keywords = new LinkedHashMap<>();

		public Builder(String topic, Map<String, String> attributes) {
			this.topic = topic;
			this.attributes = Map.copyOf(attributes);
		}

		public void pattern(String text) {
			boolean whole = text.startsWith("=");
			Matcher tokens = TOKEN.matcher(whole ? text.substring(1).strip() : text);
			StringBuilder regex = new StringBuilder(whole ? "^" : "(?:^|(?<= ))");
			List<String> captures = new ArrayList<>();
			List<String> gaps = new ArrayList<>();
			while (tokens.find()) {
				String token = tokens.group();
				boolean optional = token.length() > 1 && token.endsWith("?");
				if (optional) {
					token = token.substring(0, token.length() - 1);
				}
				if (token.equals("*")) {
					String gap = "gap" + gaps.size();
					gaps.add(gap);
					regex.append("(?<").append(gap).append(">(?:\\S+ )*?)");
				} else if (token.startsWith("{") && token.endsWith("}")) {
					String name = token.substring(1, token.length() - 1);
					captures.add(name);
					gaps.add(name);
					regex.append("(?<").append(name).append(">.+").append(tokens.end() == tokens.regionEnd() ? "" : "?").append(") ");
				} else {
					String body = token.startsWith("(") ? token.substring(1, token.length() - 1) : token;
					StringBuilder alternatives = new StringBuilder();
					for (String alternative : body.split("\\|")) {
						alternatives.append(alternatives.isEmpty() ? "" : "|").append(Pattern.quote(alternative));
					}
					regex.append("(?:(?:").append(alternatives).append(") )").append(optional ? "?" : "");
				}
			}
			if (whole) {
				regex.append("$");
			}
			this.phrases.add(new Phrase(Pattern.compile(regex.toString()), List.copyOf(captures), List.copyOf(gaps), whole));
		}

		public void keywords(String text) {
			for (String word : text.split("\\s+")) {
				int colon = word.indexOf(':');
				String key = (colon < 0 ? word : word.substring(0, colon)).replace('_', ' ');
				this.keywords.put(key, colon < 0 ? 1.0 : Double.parseDouble(word.substring(colon + 1)));
			}
		}

		public Intent build() {
			return new Intent(this.topic, this.attributes, List.copyOf(this.phrases), Map.copyOf(this.keywords));
		}
	}
}
