package dev.arcadecraft.sim;

/** Feedback cues raised by simulations. The client turns them into sounds, particles and popups. */
public enum Cue {
	// Cabinet
	SHOOT, EXPLODE, ENEMY_HIT, PLAYER_HIT, POWER_UP, LEVEL_UP, BOUNCE, BRICK, EAT, JUMP, COIN, GAME_OVER, BONUS,
	// Whack-a-mole
	MOLE_POP, MOLE_HIT, MOLE_GOLD, MOLE_CLANG, MOLE_BOMB, MALLET_MISS, MALLET_SWING,
	// Basketball
	BALL_PICKUP, BALL_THROW, BALL_BOUNCE, BALL_RIM, BALL_BOARD, HOOP_SCORE, HOOP_SWISH, HOOP_STREAK,
	// Claw
	CLAW_MOVE, CLAW_DROP, CLAW_GRAB, CLAW_CLOSE_EMPTY, CLAW_SLIP, CLAW_RELEASE, PRIZE_THUD, PRIZE_WON,
	// Shared
	COUNTDOWN, TIME_UP
}
