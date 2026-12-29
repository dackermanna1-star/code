package dev.hearthwild.landscape;

/** Categories of settlement and landmark structure, with the footprint each one prepares in the terrain. */
public enum SiteKind {
	VILLAGE("village", 104, 104, false, true),
	FARMSTEAD("farmstead", 40, 36, false, true),
	FACTORY("abandoned_factory", 72, 60, true, true),
	HOSPITAL("abandoned_hospital", 54, 46, true, true),
	LABORATORY("research_laboratory", 42, 42, true, true),
	BUNKER("underground_bunker", 40, 34, true, false),
	OFFICE_TOWER("office_tower", 40, 40, true, true),
	MALL("shopping_center", 60, 50, true, true),
	APARTMENTS("apartment_block", 54, 44, true, true),
	SCHOOL("abandoned_school", 54, 44, true, true),
	MILITARY_BASE("military_base", 66, 56, true, true);

	public final String id;
	/** Half extents along the frontage and in depth, before orientation is applied. */
	public final int halfWidth;
	public final int halfDepth;
	/** Modern sites are served by asphalt roads. */
	public final boolean modern;
	public final boolean road;

	SiteKind(String id, int halfWidth, int halfDepth, boolean modern, boolean road) {
		this.id = id;
		this.halfWidth = halfWidth;
		this.halfDepth = halfDepth;
		this.modern = modern;
		this.road = road;
	}

	/** Settlements follow the lie of the land; everything else is built on one level platform. */
	public boolean terraced() {
		return this == VILLAGE;
	}
}
