package dev.crumplezone.physics;

/** Minimal growable int array. */
public final class IntList {
	public int[] a = new int[16];
	public int size;

	public void add(int v) {
		if (size == a.length) {
			a = java.util.Arrays.copyOf(a, size * 2);
		}
		a[size++] = v;
	}

	public int get(int i) {
		return a[i];
	}

	public void clear() {
		size = 0;
	}

	public int[] toArray() {
		return java.util.Arrays.copyOf(a, size);
	}
}
