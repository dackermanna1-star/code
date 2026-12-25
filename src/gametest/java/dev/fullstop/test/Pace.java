package dev.fullstop.test;

/** How long the server may spend on background work between two client frames. */
public final class Pace {
	public static volatile long slice = 25_000_000L;

	private Pace() {
	}
}
