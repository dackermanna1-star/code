package dev.hearthwild.landscape;

import java.util.concurrent.atomic.AtomicReferenceArray;
import java.util.function.Supplier;

/**
 * Bounded, lock-free, direct-mapped cache keyed by a pair of ints. Values must be pure functions of the key: two
 * threads may compute the same entry concurrently, and an entry may be evicted at any time.
 */
public final class Cache<V> {
	private record Entry<V>(long key, V value) {
	}

	private final AtomicReferenceArray<Entry<V>> slots;
	private final int mask;

	public Cache(int size) {
		int n = Integer.highestOneBit(Math.max(16, size - 1)) << 1;
		this.slots = new AtomicReferenceArray<>(n);
		this.mask = n - 1;
	}

	public V get(int a, int b, Supplier<V> compute) {
		long key = (long) a << 32 | b & 0xFFFFFFFFL;
		int slot = (int) Hash.mix(key) & this.mask;
		Entry<V> e = this.slots.getAcquire(slot);
		if (e != null && e.key == key) {
			return e.value;
		}
		V v = compute.get();
		this.slots.setRelease(slot, new Entry<>(key, v));
		return v;
	}
}
