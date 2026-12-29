package dev.criticality.config;

import net.minecraft.util.Mth;

/** Server side options, stored in {@code config/criticality-gameplay.json}. In multiplayer the server's file applies. */
public final class GameplayConfig implements JsonConfig.Options {
	private static final String FILE = "criticality-gameplay.json";
	private static GameplayConfig instance = new GameplayConfig();

	/** Master switch for block changes. Explosions stay fully visible and audible without it. */
	public boolean terrainDestruction = true;
	/** Multiplier on blast strength against blocks. */
	public float destructionScale = 1.0F;
	/** Excavate craters. Off leaves surface damage only. */
	public boolean craters = true;
	/** Hard limit on the radius of world changes in blocks, whatever the yield. */
	public int maxDestructionRadius = 256;
	/** Server time spent on world changes per tick, in milliseconds. A tick has 50. */
	public float destructionBudgetMs = 9.0F;
	/** Load chunks which the blast reaches but nobody has loaded. */
	public boolean loadChunks = true;
	/** Light fires and leave smouldering rubble behind. */
	public boolean fires = true;
	public float fireDensity = 1.0F;

	public boolean entityDamage = true;
	public float damageScale = 1.0F;

	/** Speed of the blast wave and of its sound far from ground zero, in blocks per second. Real air is about 343. */
	public float soundSpeed = 120.0F;
	/** Players within this distance see and hear the detonation. */
	public int visibleRange = 6000;
	public int maxConcurrentDetonations = 4;

	public boolean redstoneIgnition = true;
	/** Let players without operator rights change yield, preset and fuse of placed devices. */
	public boolean everyoneCanConfigure = false;
	/** Allow players in survival mode to arm devices at all. */
	public boolean survivalIgnition = true;

	public static GameplayConfig get() {
		return instance;
	}

	public static void load() {
		instance = JsonConfig.load(FILE, GameplayConfig.class, GameplayConfig::new);
	}

	public static void save() {
		instance.sanitize();
		JsonConfig.save(FILE, instance);
	}

	@Override
	public void sanitize() {
		destructionScale = Mth.clamp(destructionScale, 0.0F, 4.0F);
		maxDestructionRadius = Mth.clamp(maxDestructionRadius, 0, 768);
		destructionBudgetMs = Mth.clamp(destructionBudgetMs, 0.5F, 40.0F);
		fireDensity = Mth.clamp(fireDensity, 0.0F, 3.0F);
		damageScale = Mth.clamp(damageScale, 0.0F, 10.0F);
		soundSpeed = Mth.clamp(soundSpeed, 20.0F, 1000.0F);
		visibleRange = Mth.clamp(visibleRange, 128, 100_000);
		maxConcurrentDetonations = Mth.clamp(maxConcurrentDetonations, 1, 16);
	}
}
