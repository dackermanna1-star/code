package dev.hearthwild.worldgen.build;

/** Sites drawn as one composition on a single level platform. */
final class Campus {
	private Campus() {
	}

	static void build(Draft d, PlotPiece.Brief b) {
		switch (b.kind()) {
			case FARMSTEAD -> {
				Industry.farmstead(d, b);
				Decay.lived(d.plan, d.rng);
				return;
			}
			case FACTORY -> Industry.factory(d, b.region());
			case MILITARY_BASE -> Industry.military(d, b.region());
			case BUNKER -> Industry.bunker(d, b.region());
			case HOSPITAL -> Institutions.hospital(d, b.region());
			case SCHOOL -> Institutions.school(d, b.region());
			case APARTMENTS -> Institutions.apartments(d, b.region());
			case LABORATORY -> Institutions.laboratory(d, b.region());
			case OFFICE_TOWER -> Commerce.tower(d, b.region());
			case MALL -> Commerce.mall(d, b.region());
			case VILLAGE -> throw new IllegalStateException("villages are drawn lot by lot");
		}
		Decay.abandoned(d.plan, d.rng, Decay.Ruin.of(b.region(), d.rng), d.plan.ground);
	}
}
