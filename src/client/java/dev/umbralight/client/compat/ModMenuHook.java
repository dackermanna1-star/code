package dev.umbralight.client.compat;

import com.terraformersmc.modmenu.api.ConfigScreenFactory;
import com.terraformersmc.modmenu.api.ModMenuApi;

import dev.umbralight.client.config.UmbraConfigScreen;

/** Adds the settings button in Mod Menu. Only loaded if Mod Menu is installed. */
public final class ModMenuHook implements ModMenuApi {
	@Override
	public ConfigScreenFactory<?> getModConfigScreenFactory() {
		return UmbraConfigScreen::new;
	}
}
