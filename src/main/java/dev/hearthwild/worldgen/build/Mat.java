package dev.hearthwild.worldgen.build;

import dev.hearthwild.block.HwBlocks;
import dev.hearthwild.landscape.Hash;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.world.level.block.state.BlockState;

/** A surface material: either one block, or a weathered blend whose stains and patches clump together naturally. */
@FunctionalInterface
public interface Mat {
	Map<String, Mat> CACHE = new ConcurrentHashMap<>();

	BlockState at(int x, int y, int z);

	/** Parses {@code "a*6|b*2|c"}: block states with optional weights. */
	static Mat of(String spec) {
		Mat m = CACHE.get(spec);
		if (m == null) {
			m = parse(spec);
			CACHE.put(spec, m);
		}
		return m;
	}

	static Mat of(BlockState s) {
		return (x, y, z) -> s;
	}

	private static Mat parse(String spec) {
		String[] parts = spec.split("\\|");
		BlockState[] states = new BlockState[parts.length];
		double[] upTo = new double[parts.length];
		double sum = 0;
		for (int i = 0; i < parts.length; i++) {
			int k = parts[i].indexOf('*');
			states[i] = HwBlocks.state(k < 0 ? parts[i] : parts[i].substring(0, k));
			sum += k < 0 ? 1 : Double.parseDouble(parts[i].substring(k + 1));
			upTo[i] = sum;
		}
		if (states.length == 1) {
			return of(states[0]);
		}
		double total = sum;
		long seed = Hash.mix(spec.hashCode());
		return (x, y, z) -> {
			double n = 0.55 * smooth(seed, x / 3.7, y / 3.1, z / 3.7) + 0.45 * Hash.unit(seed + 1, x, y, z);
			// The blend of a smooth and a white field is bell-shaped; spread it back out to roughly uniform.
			double u = Math.max(0, Math.min(0.9999, (n - 0.5) * 1.62 + 0.5)) * total;
			for (int i = 0; i < upTo.length; i++) {
				if (u < upTo[i]) {
					return states[i];
				}
			}
			return states[0];
		};
	}

	static double smooth(long seed, double x, double y, double z) {
		int xi = (int) Math.floor(x), yi = (int) Math.floor(y), zi = (int) Math.floor(z);
		double fx = ease(x - xi), fy = ease(y - yi), fz = ease(z - zi);
		double v = 0;
		for (int i = 0; i < 8; i++) {
			int a = i & 1, b = i >> 1 & 1, c = i >> 2;
			v += Hash.unit(seed, xi + a, yi + b, zi + c) * (a == 0 ? 1 - fx : fx) * (b == 0 ? 1 - fy : fy) * (c == 0 ? 1 - fz : fz);
		}
		return v;
	}

	private static double ease(double t) {
		return t * t * (3 - 2 * t);
	}
}
