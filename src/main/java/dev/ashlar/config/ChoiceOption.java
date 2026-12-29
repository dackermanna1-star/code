package dev.ashlar.config;

import java.util.List;
import java.util.Locale;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

import net.minecraft.network.chat.Component;

/** A setting with a fixed list of named choices, backed by an enum. */
public final class ChoiceOption<E extends Enum<E>> extends Option<E> {
	private final List<E> choices;

	ChoiceOption(String id, E defaultValue) {
		super(id, defaultValue);
		this.choices = List.of(defaultValue.getDeclaringClass().getEnumConstants());
	}

	public List<E> choices() {
		return this.choices;
	}

	public boolean is(E choice) {
		return this.get() == choice;
	}

	public void cycle(int direction) {
		this.set(this.choices.get(Math.floorMod(this.get().ordinal() + direction, this.choices.size())));
	}

	public Component choiceText(E choice) {
		return Component.translatable("ashlar.choice." + choice.getDeclaringClass().getSimpleName().toLowerCase(Locale.ROOT) + "." + key(choice));
	}

	@Override
	public Component valueText() {
		return this.choiceText(this.get());
	}

	@Override
	protected E sanitise(E value) {
		return value;
	}

	private static String key(Enum<?> choice) {
		return choice.name().toLowerCase(Locale.ROOT);
	}

	@Override
	JsonElement toJson() {
		return new JsonPrimitive(key(this.get()));
	}

	@Override
	void fromJson(JsonElement json) {
		if (json.isJsonPrimitive()) {
			String name = json.getAsString();
			this.choices.stream().filter(choice -> key(choice).equals(name)).findFirst().ifPresent(this::set);
		}
	}
}
