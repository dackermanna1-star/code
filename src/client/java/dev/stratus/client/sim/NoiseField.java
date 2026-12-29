package dev.stratus.client.sim;

import net.minecraft.util.Mth;

import java.util.Arrays;
import java.util.random.RandomGenerator;
import java.util.random.RandomGeneratorFactory;

/**
 * One tileable 256x256 RGBA noise tile that every shader and every CPU-side query samples.
 *
 * <ul>
 *     <li>R, G: white noise, arranged so one bilinear fetch yields two adjacent slices of 3D value noise.</li>
 *     <li>B: broad fractal noise (4 to 64 cycles per tile), used for cloud cover, storm cells, gusts and puddles.</li>
 *     <li>A: fine fractal noise (24 to 96 cycles per tile), used for erosion and small-scale variation.</li>
 * </ul>
 *
 * <p>B and A are histogram-equalised, so {@code value < p} holds for exactly the fraction {@code p} of the tile.
 * Thresholds can therefore be read as area coverage. Because the CPU uses the same data as the GPU, the rain that is
 * heard and simulated at the player's position matches the storm cell that is drawn there.
 */
public final class NoiseField {
	public static final int SIZE = 256;
	/** Offset between the two value-noise slices; the shader function {@code stratus_noise3} relies on it. */
	private static final int SLICE_X = 37;
	private static final int SLICE_Y = 17;

	private static final float[] BROAD = equalize(fractal(0x5EEDL, 4, 5));
	private static final float[] FINE = equalize(fractal(0xF1DEL, 24, 3));

	private NoiseField() {
	}

	/** Texture data, tightly packed RGBA. */
	public static byte[] createTextureData() {
		byte[] white = new byte[SIZE * SIZE];
		random(0xA11CEL).nextBytes(white);
		byte[] data = new byte[SIZE * SIZE * 4];
		for (int y = 0; y < SIZE; y++) {
			for (int x = 0; x < SIZE; x++) {
				int i = y * SIZE + x;
				data[i * 4] = white[i];
				data[i * 4 + 1] = white[wrap(y - SLICE_Y) * SIZE + wrap(x - SLICE_X)];
				data[i * 4 + 2] = quantize(BROAD[i]);
				data[i * 4 + 3] = quantize(FINE[i]);
			}
		}

		return data;
	}

	/** Bilinear sample of the broad channel with the same addressing as a repeating linear GPU sampler. */
	public static float broad(double u, double v) {
		return sample(BROAD, u, v);
	}

	public static float fine(double u, double v) {
		return sample(FINE, u, v);
	}

	private static float sample(float[] data, double u, double v) {
		double x = u * SIZE - 0.5;
		double y = v * SIZE - 0.5;
		int x0 = Mth.floor(x);
		int y0 = Mth.floor(y);
		float fx = (float) (x - x0);
		float fy = (float) (y - y0);
		int xa = wrap(x0);
		int xb = wrap(x0 + 1);
		int ya = wrap(y0) * SIZE;
		int yb = wrap(y0 + 1) * SIZE;
		return Mth.lerp(fy, Mth.lerp(fx, data[ya + xa], data[ya + xb]), Mth.lerp(fx, data[yb + xa], data[yb + xb]));
	}

	private static float[] fractal(long seed, int baseCells, int octaves) {
		float[] out = new float[SIZE * SIZE];
		float amplitude = 1.0F;
		int cells = baseCells;
		for (int octave = 0; octave < octaves; octave++) {
			addGradientNoise(out, seed + octave * 7919L, cells, amplitude);
			cells *= 2;
			amplitude *= 0.52F;
		}

		return out;
	}

	private static void addGradientNoise(float[] out, long seed, int cells, float amplitude) {
		RandomGenerator random = random(seed);
		float[] gx = new float[cells * cells];
		float[] gy = new float[cells * cells];
		for (int i = 0; i < gx.length; i++) {
			double angle = random.nextDouble() * Math.PI * 2.0;
			gx[i] = (float) Math.cos(angle);
			gy[i] = (float) Math.sin(angle);
		}

		for (int y = 0; y < SIZE; y++) {
			float py = (y + 0.5F) / SIZE * cells;
			int cy = (int) py;
			float fy = py - cy;
			float sy = fade(fy);
			for (int x = 0; x < SIZE; x++) {
				float px = (x + 0.5F) / SIZE * cells;
				int cx = (int) px;
				float fx = px - cx;
				float sx = fade(fx);
				int x1 = (cx + 1) % cells;
				int y1 = (cy + 1) % cells;
				int i00 = cy * cells + cx;
				int i10 = cy * cells + x1;
				int i01 = y1 * cells + cx;
				int i11 = y1 * cells + x1;
				float n00 = gx[i00] * fx + gy[i00] * fy;
				float n10 = gx[i10] * (fx - 1.0F) + gy[i10] * fy;
				float n01 = gx[i01] * fx + gy[i01] * (fy - 1.0F);
				float n11 = gx[i11] * (fx - 1.0F) + gy[i11] * (fy - 1.0F);
				out[y * SIZE + x] += amplitude * Mth.lerp(sy, Mth.lerp(sx, n00, n10), Mth.lerp(sx, n01, n11));
			}
		}
	}

	private static float[] equalize(float[] values) {
		float[] sorted = values.clone();
		Arrays.sort(sorted);
		float[] out = new float[values.length];
		for (int i = 0; i < values.length; i++) {
			int rank = Arrays.binarySearch(sorted, values[i]);
			out[i] = Math.max(rank, 0) / (float) (values.length - 1);
		}

		return out;
	}

	private static float fade(float t) {
		return t * t * t * (t * (t * 6.0F - 15.0F) + 10.0F);
	}

	private static byte quantize(float value) {
		return (byte) Math.round(Mth.clamp(value, 0.0F, 1.0F) * 255.0F);
	}

	private static int wrap(int i) {
		return i & SIZE - 1;
	}

	private static RandomGenerator random(long seed) {
		// Fixed algorithm: every client must build the identical tile.
		return RandomGeneratorFactory.of("L64X128MixRandom").create(seed);
	}
}
