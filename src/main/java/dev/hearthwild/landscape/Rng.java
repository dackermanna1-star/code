package dev.hearthwild.landscape;

import java.util.List;

/** Small deterministic generator used by planners and builders. Cheap to create, never shared. */
public final class Rng {
	private long s;

	public Rng(long seed) {
		this.s = Hash.mix(seed ^ 0x5DEECE66DL);
	}

	public long next() {
		this.s += 0x9E3779B97F4A7C15L;
		return Hash.mix(this.s);
	}

	public double unit() {
		return (this.next() >>> 11) * 0x1.0p-53;
	}

	/** Uniform integer in [0, n). */
	public int below(int n) {
		return n <= 1 ? 0 : (int) (this.unit() * n);
	}

	/** Uniform integer in [a, b]. */
	public int range(int a, int b) {
		return b <= a ? a : a + this.below(b - a + 1);
	}

	public double range(double a, double b) {
		return a + (b - a) * this.unit();
	}

	public boolean chance(double p) {
		return this.unit() < p;
	}

	@SafeVarargs
	public final <T> T pick(T... options) {
		return options[this.below(options.length)];
	}

	public <T> T pick(List<T> options) {
		return options.get(this.below(options.size()));
	}

	public <T> void shuffle(List<T> list) {
		for (int i = list.size() - 1; i > 0; i--) {
			int j = this.below(i + 1);
			T t = list.get(i);
			list.set(i, list.get(j));
			list.set(j, t);
		}
	}

	public Rng fork(long salt) {
		return new Rng(this.next() ^ salt * 0x9E3779B97F4A7C15L);
	}
}
