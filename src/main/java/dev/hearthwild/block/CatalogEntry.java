package dev.hearthwild.block;

import com.google.gson.Gson;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;

/** One block definition written by {@code tools/assetgen/catalog.py}. Fields absent from the JSON keep their defaults. */
public final class CatalogEntry {
	public String id;
	public String kind;
	public String mat;
	public String tab;
	public String layer = "solid";
	public String tint;
	public String sway;
	public String soil = "soil";
	public String on = "ground";
	public String of;
	public String log;
	public String tree;
	public double[][] shape;
	public double radius = 8;
	public int light;
	public int color = -1;
	public int rgb = -1;
	public boolean replaceable;
	public boolean prickly;
	public boolean decal;
	public boolean open;

	static List<CatalogEntry> load() {
		try (Reader in = new InputStreamReader(Objects.requireNonNull(CatalogEntry.class.getResourceAsStream("/hearthwild/catalog.json")), StandardCharsets.UTF_8)) {
			return List.of(new Gson().fromJson(in, CatalogEntry[].class));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
