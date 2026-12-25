package com.casinocraft.menu;

/** Everything a player can ask a machine to do from its interface. The server validates every request. */
public enum MachineAction {
	/** a = denomination index, b = number of pieces. */
	INSERT,
	CASH_OUT,
	SLOT_SPIN,
	/** a = index into the configured line bets. */
	SLOT_SET_BET,
	/** a = number of lines. */
	SLOT_SET_LINES,
	/** a = bet spot, b = chip index. */
	ROULETTE_PLACE,
	/** a = bet spot. */
	ROULETTE_REMOVE,
	ROULETTE_CLEAR,
	ROULETTE_REBET,
	ROULETTE_SPIN,
	/** a = chute position in thousandths of a block. */
	PUSHER_DROP,
	/** a = chute position in thousandths of a block. */
	PUSHER_AIM,
	PUSHER_COLLECT
}
