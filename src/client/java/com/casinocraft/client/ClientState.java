package com.casinocraft.client;

import com.casinocraft.config.ClientRules;
import com.casinocraft.network.JackpotPayload;

/** What the server told this client about itself. */
public final class ClientState {
	private static ClientRules rules = ClientRules.current();
	private static JackpotPayload jackpots = new JackpotPayload(0, 0);

	private ClientState() {
	}

	public static ClientRules rules() {
		return rules;
	}

	static void setRules(ClientRules newRules) {
		rules = newRules;
	}

	public static JackpotPayload jackpots() {
		return jackpots;
	}

	static void setJackpots(JackpotPayload newJackpots) {
		jackpots = newJackpots;
	}

	static void reset() {
		rules = ClientRules.current();
		jackpots = new JackpotPayload(0, 0);
	}
}
