package net.alicemod.client;

import net.alicemod.AliceConfig;
import net.fabricmc.loader.api.FabricLoader;

/** Settings of this player's own game, in {@code config/alice-client.json}. */
public final class ClientConfig {
	private static ClientConfig instance = new ClientConfig();

	/** Show her face next to what she says. */
	public boolean portrait = true;
	/** Turn towards her and close in slightly while talking. */
	public boolean conversationCamera = true;
	/** Show what she says in passing at the bottom of the screen. */
	public boolean captions = true;
	/** Use Minecraft's own font instead of the smoother one. */
	public boolean minecraftFont = false;
	/** Opacity of the window's background, 0 to 1. */
	public float backgroundOpacity = 0.72f;

	public static ClientConfig get() {
		return instance;
	}

	static void load() {
		instance = AliceConfig.load(FabricLoader.getInstance().getConfigDir().resolve("alice-client.json"), ClientConfig.class, new ClientConfig());
		instance.backgroundOpacity = Math.clamp(instance.backgroundOpacity, 0.0f, 1.0f);
	}
}
