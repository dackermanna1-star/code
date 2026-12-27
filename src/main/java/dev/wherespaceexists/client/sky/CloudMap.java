package dev.wherespaceexists.client.sky;

import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.util.stream.IntStream;

/**
 * Four tiling layers of noise packed into one small texture, from which every cloud on the planet is built.
 * Red holds weather systems, green clumps, blue fine detail, alpha high streaks.
 */
public final class CloudMap {
	public static final int SIZE = 512;
	public static final int MIP_LEVELS = 10;

	private final byte[][] mips = new byte[MIP_LEVELS][];

	public CloudMap() {
		float[][] layers = new float[4][SIZE * SIZE];
		IntStream.range(0, SIZE).parallel().forEach(y -> {
			for (int x = 0; x < SIZE; x++) {
				double u = (double) x / SIZE;
				double v = (double) y / SIZE;
				int at = x + y * SIZE;
				// Bending the noise with more noise curls it into fronts and spirals.
				double warpU = fractal(u, v, 3, 4, 11) * 0.16;
				double warpV = fractal(u, v, 3, 4, 23) * 0.16;
				double curlU = fractal(u + warpU, v + warpV, 5, 4, 37) * 0.09;
				double curlV = fractal(u + warpU, v + warpV, 5, 4, 41) * 0.09;
				layers[0][at] = (float) fractal(u + warpU + curlU, v + warpV + curlV, 4, 6, 5);
				layers[1][at] = (float) (fractal(u + curlU * 0.4, v + curlV * 0.4, 9, 5, 53) - Math.abs(fractal(u, v, 18, 3, 59)) * 0.35);
				layers[2][at] = (float) -Math.abs(fractal(u, v, 12, 4, 71));
				layers[3][at] = (float) fractal(u * 1.0 + warpU * 1.6, v + curlV * 0.5, 4, 6, 83, 5);
			}
		});

		byte[] base = new byte[SIZE * SIZE * 4];
		for (int layer = 0; layer < 4; layer++) {
			normalise(layers[layer]);
			for (int i = 0; i < SIZE * SIZE; i++) {
				base[i * 4 + layer] = (byte) Math.round(layers[layer][i] * 255.0F);
			}
		}
		this.mips[0] = base;
		for (int level = 1; level < MIP_LEVELS; level++) {
			this.mips[level] = halve(this.mips[level - 1], SIZE >> level);
		}
	}

	/** Caller frees the result. */
	public ByteBuffer pixels(int level) {
		return MemoryUtil.memAlloc(this.mips[level].length).put(this.mips[level]).flip();
	}

	/** Centres a layer on one half with a consistent spread, so thresholds in the shaders mean the same everywhere. */
	private static void normalise(float[] layer) {
		double sum = 0.0;
		double squares = 0.0;
		for (float value : layer) {
			sum += value;
			squares += value * value;
		}
		double mean = sum / layer.length;
		double spread = Math.sqrt(squares / layer.length - mean * mean);
		for (int i = 0; i < layer.length; i++) {
			layer[i] = (float) Math.clamp(0.5 + (layer[i] - mean) / spread * 0.21, 0.0, 1.0);
		}
	}

	private static byte[] halve(byte[] source, int size) {
		byte[] result = new byte[size * size * 4];
		for (int y = 0; y < size; y++) {
			for (int x = 0; x < size; x++) {
				for (int c = 0; c < 4; c++) {
					int a = (x * 2 + y * 2 * size * 2) * 4 + c;
					int row = size * 2 * 4;
					int total = (source[a] & 255) + (source[a + 4] & 255) + (source[a + row] & 255) + (source[a + row + 4] & 255);
					result[(x + y * size) * 4 + c] = (byte) ((total + 2) >> 2);
				}
			}
		}
		return result;
	}

	private static double fractal(double u, double v, int frequency, int octaves, int seed) {
		return fractal(u, v, frequency, octaves, seed, 1);
	}

	private static double fractal(double u, double v, int frequency, int octaves, int seed, int stretch) {
		double total = 0.0;
		double weight = 1.0;
		for (int i = 0; i < octaves; i++) {
			total += gradient(u * frequency, v * frequency * stretch, frequency, frequency * stretch, seed + i * 101) * weight;
			frequency *= 2;
			weight *= 0.52;
		}
		return total;
	}

	/** Gradient noise that repeats after the given number of cells in each direction. */
	private static double gradient(double x, double y, int periodX, int periodY, int seed) {
		int x0 = (int) Math.floor(x);
		int y0 = (int) Math.floor(y);
		double fx = x - x0;
		double fy = y - y0;
		double sx = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0);
		double sy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0);
		double a = corner(x0, y0, fx, fy, periodX, periodY, seed);
		double b = corner(x0 + 1, y0, fx - 1.0, fy, periodX, periodY, seed);
		double c = corner(x0, y0 + 1, fx, fy - 1.0, periodX, periodY, seed);
		double d = corner(x0 + 1, y0 + 1, fx - 1.0, fy - 1.0, periodX, periodY, seed);
		double top = a + (b - a) * sx;
		return top + (c + (d - c) * sx - top) * sy;
	}

	private static double corner(int x, int y, double dx, double dy, int periodX, int periodY, int seed) {
		int hash = Math.floorMod(x, periodX) * 374761393 + Math.floorMod(y, periodY) * 668265263 + seed * 1274126177;
		hash = (hash ^ hash >>> 13) * 1103515245;
		hash ^= hash >>> 16;
		double angle = (hash & 0xFFFF) * (Math.PI * 2.0 / 65536.0);
		return Math.cos(angle) * dx + Math.sin(angle) * dy;
	}
}
