package dev.ashlar.config;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;

public final class ToggleOption extends Option<Boolean> {
	ToggleOption(String id, boolean defaultValue) {
		super(id, defaultValue);
	}

	public boolean on() {
		return this.get();
	}

	@Override
	public Component valueText() {
		return CommonComponents.optionStatus(this.get());
	}

	@Override
	protected Boolean sanitise(Boolean value) {
		return value;
	}

	@Override
	JsonElement toJson() {
		return new JsonPrimitive(this.get());
	}

	@Override
	void fromJson(JsonElement json) {
		if (json.isJsonPrimitive() && json.getAsJsonPrimitive().isBoolean()) {
			this.set(json.getAsBoolean());
		}
	}
}
