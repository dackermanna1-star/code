package com.casinocraft.block.entity;

import com.casinocraft.currency.Winnings;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/** What one machine remembers about one player: their money and the settings they last played with. */
public final class PlayerAccount {
	long credit;
	/** Coins and prizes lying in the tray, not yet collected. */
	Winnings tray = Winnings.NONE;
	long lastWin;
	int lineBet;
	int lines = 9;

	/** Everything the player would lose if the account disappeared. */
	Winnings balance() {
		return this.tray.plus(Winnings.ofCoins(this.credit));
	}

	void save(ValueOutput output) {
		output.putLong("credit", this.credit);
		if (!this.tray.isEmpty()) {
			output.store("tray", Winnings.CODEC, this.tray);
		}
		output.putLong("last_win", this.lastWin);
		output.putInt("line_bet", this.lineBet);
		output.putInt("lines", this.lines);
	}

	static PlayerAccount load(ValueInput input) {
		PlayerAccount account = new PlayerAccount();
		account.credit = Math.max(input.getLongOr("credit", 0), 0);
		account.tray = input.read("tray", Winnings.CODEC).orElse(Winnings.NONE);
		account.lastWin = input.getLongOr("last_win", 0);
		account.lineBet = input.getIntOr("line_bet", 0);
		account.lines = input.getIntOr("lines", 9);
		return account;
	}
}
