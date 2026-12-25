package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.List;

/**
 * A small test on {@link Facts}, written as space separated terms that must all hold:
 * {@code (night land=forest|taiga bond>=2 !underground)}. Within a term {@code |} means "or", either between
 * values of one name or between whole terms.
 */
public record Condition(List<List<Test>> terms) {
	public static final Condition ALWAYS = new Condition(List.of());

	private enum Op {
		HAS, IS, AT_LEAST, AT_MOST, ABOVE, BELOW
	}

	private record Test(String name, Op op, String value, boolean negated) {
		boolean holds(Facts facts) {
			boolean result = switch (this.op) {
				case HAS -> facts.has(this.name);
				case IS -> this.value.equals(facts.get(this.name));
				case AT_LEAST -> facts.number(this.name) >= Double.parseDouble(this.value);
				case AT_MOST -> facts.number(this.name) <= Double.parseDouble(this.value);
				case ABOVE -> facts.number(this.name) > Double.parseDouble(this.value);
				case BELOW -> facts.number(this.name) < Double.parseDouble(this.value);
			};
			return result != this.negated;
		}
	}

	public static Condition parse(String text) {
		if (text.isBlank()) {
			return ALWAYS;
		}
		List<List<Test>> terms = new ArrayList<>();
		for (String term : text.trim().split("\\s+")) {
			List<Test> alternatives = new ArrayList<>();
			String carriedName = null;
			for (String part : term.split("\\|")) {
				boolean negated = part.startsWith("!");
				String body = negated ? part.substring(1) : part;
				Test test = parseTest(body, negated);
				if (test.op == Op.HAS && carriedName != null) {
					// "land=forest|taiga": the second value belongs to the same name.
					test = new Test(carriedName, Op.IS, body.replace('_', ' '), negated);
				} else if (test.op == Op.IS) {
					carriedName = test.name;
				}
				alternatives.add(test);
			}
			terms.add(List.copyOf(alternatives));
		}
		return new Condition(List.copyOf(terms));
	}

	private static Test parseTest(String body, boolean negated) {
		String[] symbols = {">=", "<=", "=", ">", "<"};
		Op[] ops = {Op.AT_LEAST, Op.AT_MOST, Op.IS, Op.ABOVE, Op.BELOW};
		for (int i = 0; i < symbols.length; i++) {
			int at = body.indexOf(symbols[i]);
			if (at > 0) {
				String value = body.substring(at + symbols[i].length());
				if (ops[i] != Op.IS) {
					Double.parseDouble(value);
				}
				return new Test(body.substring(0, at), ops[i], value.replace('_', ' '), negated);
			}
		}
		if (body.isEmpty()) {
			throw new IllegalArgumentException("empty condition");
		}
		return new Test(body, Op.HAS, "", negated);
	}

	public boolean test(Facts facts) {
		for (List<Test> term : this.terms) {
			boolean any = false;
			for (Test test : term) {
				if (test.holds(facts)) {
					any = true;
					break;
				}
			}
			if (!any) {
				return false;
			}
		}
		return true;
	}

	/** More terms describe a rarer situation, so lines written for it are preferred when it occurs. */
	public int specificity() {
		return this.terms.size();
	}

	/** Every name mentioned, for checking the scripts. */
	public List<String> names() {
		return this.terms.stream().flatMap(List::stream).map(Test::name).distinct().toList();
	}
}
