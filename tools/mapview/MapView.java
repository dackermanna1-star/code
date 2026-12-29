import dev.hearthwild.landscape.*;
import java.awt.image.BufferedImage;
import java.io.File;
import java.util.stream.IntStream;
import javax.imageio.ImageIO;

/** Offline map renderer: java MapView seed centreX centreZ blocksPerPixel size out.png */
public final class MapView {
	/** Perspective view: persp seed eyeX eyeZ headingDegrees eyeAboveGround out.png */
	static void perspective(String[] a) throws Exception {
		Landscape land = new Landscape(Long.parseLong(a[1]), Settings.DEFAULT);
		double ex = Double.parseDouble(a[2]), ez = Double.parseDouble(a[3]), hd = Math.toRadians(Double.parseDouble(a[4]));
		Column e = new Column();
		land.column(ex, ez, e);
		double ey = Math.max(e.height, 63) + Double.parseDouble(a[5]);
		int w = 1000, hgt = 520;
		double far = 1100, focal = w * 0.62, horizon = hgt * 0.36;
		BufferedImage img = new BufferedImage(w, hgt, BufferedImage.TYPE_INT_RGB);
		IntStream.range(0, w).parallel().forEach(px -> {
			Column c = new Column();
			double ang = Math.atan((px - w / 2.0) / focal);
			double dx = Math.sin(hd + ang), dz = -Math.cos(hd + ang);
			int top = hgt;
			double prev = 0;
			for (double d = 2; d < far && top > 0; d += Math.max(0.8, d * 0.0045)) {
				double x = ex + dx * d, z = ez + dz * d;
				land.column(x, z, c);
				boolean wet = c.submerged();
				double h = wet ? c.water : Math.floor(c.height + 0.5);
				double hx = c.height;
				int col = wet ? 0x2A6FB0 : c.road.on() ? 0x4A4440 : c.region.mapColor;
				Column q = new Column();
				land.column(x - 2, z - 2, q);
				double sh = wet ? 1 : Math.max(0.4, Math.min(1.45, 1 + (hx - q.height) * 0.16));
				if (!wet && Math.abs(hx - q.height) > 3.6) col = 0x85807A;
				double fog = Math.min(1, d / far); fog = fog * fog * 0.85;
				int r = (int) (Math.min(255, (col >> 16 & 255) * sh) * (1 - fog) + 176 * fog);
				int g = (int) (Math.min(255, (col >> 8 & 255) * sh) * (1 - fog) + 202 * fog);
				int b = (int) (Math.min(255, (col & 255) * sh) * (1 - fog) + 228 * fog);
				int sy = (int) (horizon + (ey - h) * focal / (d * Math.cos(ang)));
				for (int y = Math.max(0, sy); y < top; y++) img.setRGB(px, y, r << 16 | g << 8 | b);
				top = Math.min(top, Math.max(0, sy));
			}
			for (int y = 0; y < top; y++) img.setRGB(px, y, 0xA8C8E8);
		});
		ImageIO.write(img, "png", new File(a[6]));
	}

	public static void main(String[] a) throws Exception {
		if (a[0].equals("persp")) {
			perspective(a);
			return;
		}
		long seed = Long.parseLong(a[0]);
		double cx = Double.parseDouble(a[1]);
		double cz = Double.parseDouble(a[2]);
		double s = Double.parseDouble(a[3]);
		int n = Integer.parseInt(a[4]);
		Landscape land = new Landscape(seed, Settings.DEFAULT);
		double[][] h = new double[n + 1][n + 1];
		int[][] rgb = new int[n + 1][n + 1];
		boolean[][] wet = new boolean[n + 1][n + 1];
		long t0 = System.nanoTime();
		IntStream.rangeClosed(0, n).parallel().forEach(j -> {
			Column c = new Column();
			for (int i = 0; i <= n; i++) {
				double x = cx + (i - n / 2) * s;
				double z = cz + (j - n / 2) * s;
				land.column(x, z, c);
				h[j][i] = c.submerged() ? c.water : c.height;
				wet[j][i] = c.submerged();
				int col = c.region.mapColor;
				if (c.submerged()) {
					int d = Math.min(c.waterDepth(), 30);
					col = c.region == Region.FROZEN_RIVER ? 0xA9CDE8 : (0x20 - d / 2) << 16 | (0x80 - d * 2) << 8 | (0xD0 - d * 2);
				} else if (c.road.on()) {
					col = c.road.road.surface == Roads.Surface.ASPHALT ? 0x303034 : 0x7A5A3A;
				} else {
					Site st = land.sites().near(x, z);
					if (st != null) {
						for (Plot p : st.plots()) {
							if (p.distance(x, z) == 0) {
								col = switch (p.use()) { case FIELD -> 0xC8A030; case SQUARE -> 0xB0B0A0; case GARDEN -> 0x50A050; case CAMPUS -> 0x8060A0; case CHAPEL -> 0xF0F0FF; default -> 0xC03030; };
							}
						}
						for (Site.Lane l : st.lanes()) {
							if (l.edge(x, z) < 0) col = 0x9A7A4A;
						}
					}
				}
				rgb[j][i] = col;
			}
		});
		double ms = (System.nanoTime() - t0) / 1e6;
		BufferedImage img = new BufferedImage(n, n, BufferedImage.TYPE_INT_RGB);
		double lo = 1e9, hi = -1e9;
		for (int j = 0; j < n; j++) {
			for (int i = 0; i < n; i++) {
				double sx = (h[j][i + 1] - h[j][i]) / s;
				double sz = (h[j + 1][i] - h[j][i]) / s;
				double shade = wet[j][i] ? 1 : Math.max(0.35, Math.min(1.5, 1 - 0.55 * (sx + sz) / Math.sqrt(1 + 0.3 * (sx * sx + sz * sz))));
				int c = rgb[j][i];
				int r = (int) Math.min(255, (c >> 16 & 255) * shade), g = (int) Math.min(255, (c >> 8 & 255) * shade), b = (int) Math.min(255, (c & 255) * shade);
				img.setRGB(i, j, r << 16 | g << 8 | b);
				lo = Math.min(lo, h[j][i]); hi = Math.max(hi, h[j][i]);
			}
		}
		ImageIO.write(img, "png", new File(a[5]));
		System.out.printf("%s: %.0f ms wall, %.1f us/col (4 threads), height %.0f..%.0f%n", a[5], ms, ms * 1000 * 4 / ((n + 1.0) * (n + 1)), lo, hi);
	}
}
