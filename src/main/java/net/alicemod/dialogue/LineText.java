package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import net.minecraft.util.RandomSource;

/**
 * Fills in written lines. {@code <a|b>} picks one wording, {@code {name}} inserts a fact,
 * {@code {name|word}} has a fallback, {@code {^name}} starts with a capital, {@code {a:name}} adds an article
 * and {@code {you:name}} turns the player's own words around ("my house" becomes "your house").
 */
public final class LineText {
	private static final Pattern CHOICE = Pattern.compile("<([^<>]*)>");
	private static final Pattern VARIABLE = Pattern.compile("\\{([^{}]+)}");

	private LineText() {
	}

	/** Names a text cannot do without. */
	public static List<String> requiredVariables(String text) {
		List<String> names = new ArrayList<>();
		Matcher matcher = VARIABLE.matcher(text);
		while (matcher.find()) {
			String body = matcher.group(1);
			if (body.indexOf('|') < 0) {
				String name = nameOf(body);
				if (!names.contains(name)) {
					names.add(name);
				}
			}
		}
		return List.copyOf(names);
	}

	private static String nameOf(String body) {
		String name = body.startsWith("^") ? body.substring(1) : body;
		return name.startsWith("a:") ? name.substring(2) : name.startsWith("you:") ? name.substring(4) : name;
	}

	public static String fill(String text, Facts facts, RandomSource random) {
		Matcher choice = CHOICE.matcher(text);
		while (choice.find()) {
			String[] options = choice.group(1).split("\\|", -1);
			text = text.substring(0, choice.start()) + options[random.nextInt(options.length)] + text.substring(choice.end());
			choice = CHOICE.matcher(text);
		}
		Matcher variable = VARIABLE.matcher(text);
		StringBuilder out = new StringBuilder();
		while (variable.find()) {
			String body = variable.group(1);
			int bar = body.indexOf('|');
			String fallback = bar < 0 ? "" : body.substring(bar + 1);
			String key = bar < 0 ? body : body.substring(0, bar);
			boolean capital = key.startsWith("^");
			String plain = capital ? key.substring(1) : key;
			String value = facts.get(nameOf(key));
			if (value == null) {
				value = fallback;
			} else if (plain.startsWith("a:")) {
				value = withArticle(value);
			} else if (plain.startsWith("you:")) {
				value = turnAround(value);
			}
			if (capital && !value.isEmpty()) {
				value = Character.toUpperCase(value.charAt(0)) + value.substring(1);
			}
			variable.appendReplacement(out, Matcher.quoteReplacement(value));
		}
		variable.appendTail(out);
		return out.toString().replace(" ,", ",").replace("  ", " ").trim();
	}

	public static String withArticle(String noun) {
		if (noun.isEmpty()) {
			return noun;
		}
		boolean plural = noun.endsWith("s") && !noun.endsWith("ss") && !noun.endsWith("us") || noun.endsWith("wool") || noun.endsWith("sand") || noun.endsWith("bread");
		if (plural) {
			return "some " + noun;
		}
		return ("aeiou".indexOf(Character.toLowerCase(noun.charAt(0))) >= 0 ? "an " : "a ") + noun;
	}

	/** Swaps first and second person so she can repeat what she was told. */
	public static String turnAround(String text) {
		StringBuilder out = new StringBuilder();
		for (String word : text.split(" ")) {
			String turned = switch (word.toLowerCase(java.util.Locale.ROOT)) {
				case "i", "me" -> "you";
				case "my" -> "your";
				case "mine" -> "yours";
				case "myself" -> "yourself";
				case "am" -> "are";
				case "you" -> "me";
				case "your" -> "my";
				case "yours" -> "mine";
				case "our" -> "our";
				default -> word;
			};
			out.append(out.isEmpty() ? "" : " ").append(turned);
		}
		return out.toString();
	}
}
