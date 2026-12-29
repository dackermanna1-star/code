package dev.terraphonic.compat;

import com.terraformersmc.modmenu.api.ConfigScreenFactory;
import com.terraformersmc.modmenu.api.ModMenuApi;
import dev.terraphonic.client.TerraphonicConfigScreen;
import net.minecraft.client.Minecraft;

/** Only loaded when Mod Menu is present. */
public final class ModMenuEntry implements ModMenuApi {
	@Override
	public ConfigScreenFactory<?> getModConfigScreenFactory() {
		return parent -> new TerraphonicConfigScreen(parent, Minecraft.getInstance().options);
	}
}
