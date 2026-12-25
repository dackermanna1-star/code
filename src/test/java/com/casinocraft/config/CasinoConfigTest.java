package com.casinocraft.config;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonParseException;
import java.io.StringReader;
import org.junit.jupiter.api.Test;

class CasinoConfigTest {
	private static CasinoConfig parse(String json) {
		return CasinoConfig.parse(new StringReader(json));
	}

	@Test
	void missingEntriesFallBackToDefaults() {
		CasinoConfig config = parse("{\"slots\": {\"jackpotSeed\": 9000}}");
		assertEquals(9000, config.slots.jackpotSeed);
		assertEquals(new CasinoConfig.Slots().jackpotFullBet, config.slots.jackpotFullBet);
		assertNotNull(config.roulette);
		assertEquals(5, config.roulette.chips.length);
	}

	@Test
	void nonsenseIsCorrected() {
		CasinoConfig config = parse("""
			{"general": {"maxCredit": -5}, "slots": {"lineBets": [10, -1, 1, 10], "jackpotContribution": 7},
			"roulette": {"chips": [1], "maxBetPerSpot": 500, "maxTotalBet": 10, "bettingSeconds": 0}, "coinPusher": null}""");
		assertTrue(config.general.maxCredit > 0);
		assertArrayEquals(new int[] {1, 10}, config.slots.lineBets);
		assertTrue(config.slots.jackpotContribution <= 0.5);
		assertEquals(5, config.roulette.chips.length);
		assertTrue(config.roulette.maxTotalBet >= config.roulette.maxBetPerSpot);
		assertTrue(config.roulette.bettingSeconds >= 3);
		assertNotNull(config.coinPusher);
	}

	@Test
	void brokenFilesAreRejected() {
		assertThrows(JsonParseException.class, () -> parse("{\"slots\": ["));
	}
}
