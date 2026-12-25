package com.casinocraft.config;

import com.casinocraft.CasinoCraft;
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import net.fabricmc.loader.api.FabricLoader;

/**
 * Server-side rules, stored in {@code config/casinocraft.json}. The server is authoritative; the values players need to
 * see are sent to their clients when they join.
 */
public final class CasinoConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final String FILE_NAME = "casinocraft.json";
	/** Highest amount any setting may use; leaves plenty of headroom before a {@code long} could overflow. */
	private static final long MONEY_LIMIT = 1_000_000_000L;

	private static volatile CasinoConfig instance = new CasinoConfig().sanitize();

	public General general = new General();
	public Slots slots = new Slots();
	public Roulette roulette = new Roulette();
	public CoinPusher coinPusher = new CoinPusher();

	public static final class General {
		/** Most credit a single player can load into one machine. Winnings may exceed it. */
		public long maxCredit = 100_000;
		/** Announce progressive jackpots to the whole server. */
		public boolean announceJackpots = true;
	}

	public static final class Slots {
		/** Selectable bets per payline, in coins. */
		public int[] lineBets = {1, 2, 5, 10, 25, 50, 100};
		/** The progressive jackpot restarts at this value after it has been won. */
		public long jackpotSeed = 2500;
		/** Share of every bet that feeds the progressive jackpot. */
		public double jackpotContribution = 0.015;
		/** Total bet that qualifies for the whole jackpot. Smaller bets win a proportional share. */
		public long jackpotFullBet = 100;
	}

	public static final class Roulette {
		/** The five chips players can place, in coins. */
		public int[] chips = {1, 5, 25, 100, 500};
		public long maxBetPerSpot = 1000;
		public long maxTotalBet = 5000;
		/** Time other players get to finish betting once somebody asks for a spin. */
		public int bettingSeconds = 15;
	}

	public static final class CoinPusher {
		/** Coins credited when a gold token reaches the tray. */
		public int goldTokenValue = 5;
		/** Chances per inserted coin that the machine drops a bonus prize as well. */
		public double goldTokenChance = 0.01;
		public double emeraldChance = 0.0035;
		public double diamondChance = 0.0012;
		public double jackpotTokenChance = 0.0006;
		public long jackpotSeed = 50;
		public double jackpotContribution = 0.01;
	}

	public static CasinoConfig get() {
		return instance;
	}

	private static Path path() {
		return FabricLoader.getInstance().getConfigDir().resolve(FILE_NAME);
	}

	/** Loads the file at startup. A broken file is reported and left untouched, and the defaults are used instead. */
	public static void loadOrCreate() {
		if (Files.notExists(path())) {
			try {
				Files.createDirectories(path().getParent());
				try (Writer writer = Files.newBufferedWriter(path())) {
					GSON.toJson(instance, writer);
				}
			} catch (IOException e) {
				CasinoCraft.LOGGER.warn("Could not write the default configuration to {}", path(), e);
			}
			return;
		}
		reload();
	}

	/** Re-reads the file and returns whether that worked; on failure the current rules stay active. */
	public static boolean reload() {
		try (Reader reader = Files.newBufferedReader(path())) {
			instance = parse(reader);
			return true;
		} catch (IOException | JsonParseException e) {
			CasinoCraft.LOGGER.error("Could not read {}, keeping the current settings", path(), e);
			return false;
		}
	}

	static CasinoConfig parse(Reader reader) {
		CasinoConfig config = GSON.fromJson(reader, CasinoConfig.class);
		return (config == null ? new CasinoConfig() : config).sanitize();
	}

	/** Replaces missing sections and clamps everything into a range the machines can handle. */
	private CasinoConfig sanitize() {
		this.general = this.general == null ? new General() : this.general;
		this.slots = this.slots == null ? new Slots() : this.slots;
		this.roulette = this.roulette == null ? new Roulette() : this.roulette;
		this.coinPusher = this.coinPusher == null ? new CoinPusher() : this.coinPusher;

		this.general.maxCredit = Math.clamp(this.general.maxCredit, 100, MONEY_LIMIT);

		this.slots.lineBets = sortedPositive(this.slots.lineBets, new Slots().lineBets);
		this.slots.jackpotSeed = Math.clamp(this.slots.jackpotSeed, 0, MONEY_LIMIT);
		this.slots.jackpotContribution = Math.clamp(this.slots.jackpotContribution, 0, 0.5);
		this.slots.jackpotFullBet = Math.clamp(this.slots.jackpotFullBet, 1, MONEY_LIMIT);

		int[] chips = sortedPositive(this.roulette.chips, new Roulette().chips);
		this.roulette.chips = chips.length == 5 ? chips : new Roulette().chips;
		this.roulette.maxBetPerSpot = Math.clamp(this.roulette.maxBetPerSpot, 1, MONEY_LIMIT);
		this.roulette.maxTotalBet = Math.clamp(this.roulette.maxTotalBet, this.roulette.maxBetPerSpot, MONEY_LIMIT);
		this.roulette.bettingSeconds = Math.clamp(this.roulette.bettingSeconds, 3, 120);

		this.coinPusher.goldTokenValue = Math.clamp(this.coinPusher.goldTokenValue, 1, 1000);
		this.coinPusher.goldTokenChance = Math.clamp(this.coinPusher.goldTokenChance, 0, 0.25);
		this.coinPusher.emeraldChance = Math.clamp(this.coinPusher.emeraldChance, 0, 0.25);
		this.coinPusher.diamondChance = Math.clamp(this.coinPusher.diamondChance, 0, 0.25);
		this.coinPusher.jackpotTokenChance = Math.clamp(this.coinPusher.jackpotTokenChance, 0, 0.25);
		this.coinPusher.jackpotSeed = Math.clamp(this.coinPusher.jackpotSeed, 0, MONEY_LIMIT);
		this.coinPusher.jackpotContribution = Math.clamp(this.coinPusher.jackpotContribution, 0, 0.5);
		return this;
	}

	private static int[] sortedPositive(int[] values, int[] fallback) {
		if (values == null) {
			return fallback;
		}
		int[] cleaned = Arrays.stream(values).filter(value -> value > 0 && value <= 1_000_000).distinct().sorted().limit(16).toArray();
		return cleaned.length == 0 ? fallback : cleaned;
	}
}
