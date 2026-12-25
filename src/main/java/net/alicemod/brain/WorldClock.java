package net.alicemod.brain;

import net.minecraft.world.level.Level;

/** The parts of a day as she experiences them, and phrases for how long ago something was. */
public final class WorldClock {
	private WorldClock() {
	}

	public static long day(Level level) {
		return level.getDayTime() / 24000L;
	}

	public static String phase(Level level) {
		long time = Math.floorMod(level.getDayTime(), 24000L);
		if (time >= 23000 || time < 1000) {
			return "dawn";
		}
		if (time < 5000) {
			return "morning";
		}
		if (time < 7500) {
			return "noon";
		}
		if (time < 11500) {
			return "afternoon";
		}
		if (time < 13500) {
			return "evening";
		}
		return time < 16500 || time > 20500 ? "night" : "midnight";
	}

	public static boolean isNight(Level level) {
		long time = Math.floorMod(level.getDayTime(), 24000L);
		return time > 13000 && time < 23000;
	}

	/** "earlier today", "yesterday", "a few days ago"... */
	public static String ago(long then, long nowDay) {
		long days = nowDay - then;
		if (days <= 0) {
			return "earlier today";
		}
		if (days == 1) {
			return "yesterday";
		}
		if (days <= 4) {
			return "a few days ago";
		}
		if (days <= 9) {
			return "about a week ago";
		}
		return days <= 25 ? "a couple of weeks ago" : "a long while back";
	}
}
