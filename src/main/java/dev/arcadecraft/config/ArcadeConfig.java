package dev.arcadecraft.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.util.RandomSource;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/**
 * Server-side settings stored in {@code config/arcadecraft.json}. Missing or invalid values fall back to
 * the defaults below, and {@code /arcadecraft reload} applies edits without a restart.
 */
public final class ArcadeConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().create();
	private static ArcadeConfig instance = new ArcadeConfig();

	public General general = new General();
	public Claw claw = new Claw();
	public Redemption redemption = new Redemption();

	public static final class General {
		/** Difficulty given to newly placed machines: easy, normal, hard or expert. */
		public String defaultDifficulty = "normal";
		/** Arcade Tokens charged per play on newly placed machines. 0 means free play. */
		public int defaultPrice = 0;
		/** Global payout multiplier. */
		public double ticketMultiplier = 1.0;
		public int maxTicketsPerGame = 64;
		/** Extra tickets for setting a new number-one score. */
		public int recordBonusTickets = 10;
		/** Points needed for one ticket, per game, at normal difficulty. */
		public Map<String, Double> scorePerTicket = defaultScorePerTicket();
		/** Unattended machines occasionally play a short jingle. */
		public boolean attractSounds = true;
	}

	public static final class Claw {
		/** Chance that a perfectly centred grab holds all the way to the chute, per difficulty. */
		public Map<String, Double> holdChance = defaultHoldChance();
		/** After this many losing turns in a row a player's next grab cannot slip. 0 disables the rule. */
		public int guaranteedWinAfterLosses = 6;
		/** Refill an empty machine from the prize pool. Operators can also switch this off per machine. */
		public boolean autoRestock = true;
		public int restockDelaySeconds = 5;
		/** Prizes in a freshly placed or refilled machine (1-14). */
		public int prizesPerRestock = PrizePit.CAPACITY;
		public List<PoolEntry> prizePool = defaultPool();
	}

	public static final class Redemption {
		public List<Offer> prizes = defaultOffers();
	}

	public static final class PoolEntry {
		public String item = "";
		public int count = 1;
		public int weight = 1;

		public PoolEntry() {
		}

		private PoolEntry(String item, int count, int weight) {
			this.item = item;
			this.count = count;
			this.weight = weight;
		}
	}

	public static final class Offer {
		public String item = "";
		public int count = 1;
		public int cost = 1;

		public Offer() {
		}

		private Offer(String item, int count, int cost) {
			this.item = item;
			this.count = count;
			this.cost = cost;
		}
	}

	private static Map<String, Double> defaultScorePerTicket() {
		Map<String, Double> map = new LinkedHashMap<>();
		map.put("void_raiders", 250.0);
		map.put("brick_blaster", 80.0);
		map.put("creeper_crawl", 40.0);
		map.put("minecart_dash", 250.0);
		map.put("whack_a_mole", 120.0);
		map.put("basketball_arcade", 4.0);
		return map;
	}

	private static Map<String, Double> defaultHoldChance() {
		Map<String, Double> map = new LinkedHashMap<>();
		map.put("easy", 0.95);
		map.put("normal", 0.75);
		map.put("hard", 0.5);
		map.put("expert", 0.33);
		return map;
	}

	private static List<PoolEntry> defaultPool() {
		List<PoolEntry> pool = new ArrayList<>();
		for (String plush : new String[] {"creeper", "pig", "slime", "bee", "fox", "panda", "axolotl", "enderman"}) {
			pool.add(new PoolEntry("arcadecraft:" + plush + "_plush", 1, 10));
		}
		pool.add(new PoolEntry("arcadecraft:arcade_token", 4, 14));
		pool.add(new PoolEntry("minecraft:cookie", 8, 6));
		pool.add(new PoolEntry("minecraft:emerald", 1, 4));
		pool.add(new PoolEntry("arcadecraft:golden_creeper_plush", 1, 1));
		return pool;
	}

	private static List<Offer> defaultOffers() {
		List<Offer> offers = new ArrayList<>();
		offers.add(new Offer("minecraft:cookie", 4, 5));
		offers.add(new Offer("arcadecraft:arcade_token", 4, 10));
		offers.add(new Offer("minecraft:firework_rocket", 6, 15));
		offers.add(new Offer("arcadecraft:slime_plush", 1, 40));
		offers.add(new Offer("arcadecraft:pig_plush", 1, 40));
		offers.add(new Offer("arcadecraft:creeper_plush", 1, 60));
		offers.add(new Offer("arcadecraft:bee_plush", 1, 60));
		offers.add(new Offer("arcadecraft:fox_plush", 1, 80));
		offers.add(new Offer("arcadecraft:panda_plush", 1, 80));
		offers.add(new Offer("arcadecraft:axolotl_plush", 1, 100));
		offers.add(new Offer("arcadecraft:enderman_plush", 1, 120));
		offers.add(new Offer("minecraft:name_tag", 1, 150));
		offers.add(new Offer("minecraft:diamond", 1, 300));
		offers.add(new Offer("arcadecraft:arcade_trophy", 1, 500));
		offers.add(new Offer("arcadecraft:golden_creeper_plush", 1, 1000));
		return offers;
	}

	public static ArcadeConfig get() {
		return instance;
	}

	private static Path path() {
		return FabricLoader.getInstance().getConfigDir().resolve("arcadecraft.json");
	}

	/**
	 * Reads the file, creating it with defaults on first run.
	 *
	 * @return false when the existing file could not be parsed (the previous settings stay active)
	 */
	public static boolean load() {
		Path path = path();
		if (Files.exists(path)) {
			try (Reader reader = Files.newBufferedReader(path)) {
				ArcadeConfig loaded = GSON.fromJson(reader, ArcadeConfig.class);
				instance = loaded == null ? new ArcadeConfig() : loaded;
				instance.sanitize();
			} catch (IOException | JsonParseException e) {
				ArcadeCraft.LOGGER.error("Could not read {}; keeping the current settings and leaving the file untouched", path, e);
				return false;
			}
		} else {
			instance = new ArcadeConfig();
		}
		try {
			Files.createDirectories(path.getParent());
			Path temporary = path.resolveSibling("arcadecraft.json.tmp");
			try (Writer writer = Files.newBufferedWriter(temporary)) {
				GSON.toJson(instance, writer);
			}
			Files.move(temporary, path, StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			ArcadeCraft.LOGGER.warn("Could not save {}", path, e);
		}
		return true;
	}

	private void sanitize() {
		if (general == null) {
			general = new General();
		}
		if (claw == null) {
			claw = new Claw();
		}
		if (redemption == null) {
			redemption = new Redemption();
		}
		general.defaultPrice = Math.clamp(general.defaultPrice, 0, MAX_PRICE);
		general.ticketMultiplier = finite(general.ticketMultiplier, 1, 0, 1000);
		general.maxTicketsPerGame = Math.clamp(general.maxTicketsPerGame, 0, 6400);
		general.recordBonusTickets = Math.clamp(general.recordBonusTickets, 0, 6400);
		general.scorePerTicket = withDefaults(general.scorePerTicket, defaultScorePerTicket());
		general.scorePerTicket.replaceAll((game, value) -> finite(value, 100, 0.01, 1.0E9));
		claw.holdChance = withDefaults(claw.holdChance, defaultHoldChance());
		claw.holdChance.replaceAll((difficulty, value) -> finite(value, 0.75, 0, 1));
		claw.guaranteedWinAfterLosses = Math.max(0, claw.guaranteedWinAfterLosses);
		claw.restockDelaySeconds = Math.clamp(claw.restockDelaySeconds, 0, 86400);
		claw.prizesPerRestock = Math.clamp(claw.prizesPerRestock, 1, PrizePit.CAPACITY);
		if (claw.prizePool == null) {
			claw.prizePool = defaultPool();
		}
		if (redemption.prizes == null) {
			redemption.prizes = defaultOffers();
		}
		claw.prizePool.removeIf(entry -> entry == null || entry.item == null);
		redemption.prizes.removeIf(offer -> offer == null || offer.item == null);
	}

	public static final int MAX_PRICE = 16;
	private static final int MAX_WEIGHT = 100_000;

	private static double finite(Double value, double fallback, double min, double max) {
		return value == null || !Double.isFinite(value) ? fallback : Math.clamp(value, min, max);
	}

	private static Map<String, Double> withDefaults(Map<String, Double> values, Map<String, Double> defaults) {
		Map<String, Double> merged = new LinkedHashMap<>(defaults);
		if (values != null) {
			merged.putAll(values);
		}
		return merged;
	}

	public Difficulty defaultDifficulty() {
		return Difficulty.byId(general.defaultDifficulty);
	}

	/** Tickets earned for a score, before any record bonus. */
	public int ticketsFor(String game, int score, Difficulty difficulty) {
		double perTicket = general.scorePerTicket.getOrDefault(game, 100.0);
		double tickets = score / perTicket * difficulty.ticketFactor() * general.ticketMultiplier;
		return (int) Math.min(general.maxTicketsPerGame, Math.floor(tickets));
	}

	public double holdChance(Difficulty difficulty) {
		return claw.holdChance.getOrDefault(difficulty.id(), 0.75);
	}

	/** Weighted pick from the claw machine prize pool; empty when no entry names a known item. */
	public ItemStack rollPrize(RandomSource random) {
		List<ItemStack> stacks = new ArrayList<>();
		List<Integer> weights = new ArrayList<>();
		int total = 0;
		for (PoolEntry entry : claw.prizePool) {
			ItemStack stack = resolve(entry.item, entry.count);
			if (!stack.isEmpty() && entry.weight > 0) {
				stacks.add(stack);
				int weight = Math.min(entry.weight, MAX_WEIGHT);
				weights.add(weight);
				total += weight;
			}
		}
		if (total <= 0) {
			return ItemStack.EMPTY;
		}
		int roll = random.nextInt(total);
		for (int i = 0; i < stacks.size(); i++) {
			roll -= weights.get(i);
			if (roll < 0) {
				return stacks.get(i);
			}
		}
		return stacks.getLast();
	}

	/** Redemption offers with unknown items filtered out. */
	public List<PrizeOffer> prizeOffers() {
		List<PrizeOffer> offers = new ArrayList<>();
		for (Offer offer : redemption.prizes) {
			ItemStack stack = resolve(offer.item, offer.count);
			if (!stack.isEmpty() && offers.size() < PrizeOffer.MAX_OFFERS) {
				offers.add(new PrizeOffer(stack, Math.max(0, offer.cost)));
			}
		}
		return offers;
	}

	private static ItemStack resolve(String name, int count) {
		Identifier id = Identifier.tryParse(name);
		Item item = id == null ? Items.AIR : BuiltInRegistries.ITEM.getOptional(id).orElse(Items.AIR);
		if (item == Items.AIR) {
			ArcadeCraft.LOGGER.warn("Ignoring unknown prize item '{}' in arcadecraft.json", name);
			return ItemStack.EMPTY;
		}
		ItemStack stack = new ItemStack(item);
		stack.setCount(Math.clamp(count, 1, stack.getMaxStackSize()));
		return stack;
	}
}
