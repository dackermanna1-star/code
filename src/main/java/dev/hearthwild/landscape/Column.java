package dev.hearthwild.landscape;

/** Everything the generator knows about one block column. Heights are "first empty block" (solid fills y < ground). */
public final class Column {
	public static final int DRY = Integer.MIN_VALUE;

	public final Relief.Fields fields = new Relief.Fields();
	public final Rivers.Reach reach = new Rivers.Reach();
	public final Roads.Hit road = new Roads.Hit();

	/** Real-valued surface elevation. */
	public double height;
	/** First empty block above the terrain. */
	public int ground;
	/** First empty block above water, or {@link #DRY}. */
	public int water = DRY;
	/** Steepness as rise over run, filled in by {@link Tile}. */
	public float slope;
	/** Aspect: positive when the slope faces north (away from the sun). */
	public float north;
	public Region region = Region.ROLLING_MEADOWS;
	public Geology geology = Geology.GRANITE;
	/** Amplitude in blocks of the 3D displacement that produces overhangs. */
	public float overhang;
	/** 0 outside settlements, 1 on prepared ground. */
	public float site;
	public byte landmark;

	public boolean submerged() {
		return this.water > this.ground;
	}

	public int waterDepth() {
		return this.water > this.ground ? this.water - this.ground : 0;
	}
}
