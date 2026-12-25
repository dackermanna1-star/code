package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import net.alicemod.character.Emotion;
import net.alicemod.memory.MemoryKind;

/**
 * Something that happens because a line was said or an answer was chosen, for example
 * {@code trust+1}, {@code set:likes_rain=yes}, {@code do:follow}, {@code mood:happy} or {@code end}.
 */
public record Effect(Type type, String key, String value, float amount) {
	public enum Type {
		BOND, SET, FORGET, DO, MOOD, REMEMBER, END
	}

	public static final Set<String> ACTIONS = Set.of(
		"follow", "stay", "come", "sit", "stand", "guide_home", "guide_death", "set_home", "look_player", "gift", "introduce", "point_home", "point_death", "forgive", "bond_up"
	);

	public static List<Effect> parseAll(String text) {
		List<Effect> effects = new ArrayList<>();
		for (String word : text.trim().split("\\s+")) {
			if (!word.isEmpty()) {
				effects.add(parse(word));
			}
		}
		return List.copyOf(effects);
	}

	public static Effect parse(String word) {
		if (word.equals("end")) {
			return new Effect(Type.END, "", "", 0);
		}
		int colon = word.indexOf(':');
		if (colon > 0) {
			String rest = word.substring(colon + 1);
			int equals = rest.indexOf('=');
			String key = equals < 0 ? rest : rest.substring(0, equals);
			String value = equals < 0 ? "" : rest.substring(equals + 1).replace('_', ' ');
			return switch (word.substring(0, colon)) {
				case "set" -> new Effect(Type.SET, key, value.isEmpty() ? "yes" : value, 0);
				case "forget" -> new Effect(Type.FORGET, key, "", 0);
				case "do" -> {
					if (!ACTIONS.contains(key)) {
						throw new IllegalArgumentException("unknown action " + key);
					}
					yield new Effect(Type.DO, key, "", 0);
				}
				case "mood" -> {
					if (Emotion.byName(key) == null) {
						throw new IllegalArgumentException("unknown emotion " + key);
					}
					yield new Effect(Type.MOOD, key, "", 0);
				}
				case "remember" -> {
					if (MemoryKind.byName(key) == null) {
						throw new IllegalArgumentException("unknown memory kind " + key);
					}
					yield new Effect(Type.REMEMBER, key, value, 0);
				}
				default -> throw new IllegalArgumentException("unknown effect " + word);
			};
		}
		for (String axis : List.of("trust", "affection", "familiarity")) {
			if (word.startsWith(axis)) {
				return new Effect(Type.BOND, axis, "", Float.parseFloat(word.substring(axis.length())));
			}
		}
		throw new IllegalArgumentException("unknown effect " + word);
	}
}
