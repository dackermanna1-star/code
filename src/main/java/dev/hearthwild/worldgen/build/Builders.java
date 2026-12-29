package dev.hearthwild.worldgen.build;

import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.SiteKind;

/** Maps a brief to the code that draws it, and states how much space the result may need. */
final class Builders {
	private Builders() {
	}

	/** Extra room around the lot for eaves, sails and overhanging trees. */
	static int margin(PlotPiece.Brief b) {
		return b.kind() == SiteKind.VILLAGE ? 5 : 3;
	}

	static int depth(PlotPiece.Brief b) {
		return switch (b.kind()) {
			case VILLAGE -> 10;
			case BUNKER, LABORATORY -> 30;
			default -> 14;
		};
	}

	static int height(PlotPiece.Brief b) {
		return switch (b.kind()) {
			case VILLAGE -> 34;
			case FARMSTEAD -> 30;
			case OFFICE_TOWER -> 110;
			case FACTORY -> 64;
			case BUNKER, MALL, SCHOOL -> 34;
			default -> 54;
		};
	}

	static void build(Draft d, PlotPiece.Brief b) {
		if (b.kind() != SiteKind.VILLAGE) {
			Campus.build(d, b);
			return;
		}
		Plot p = b.plot();
		Style s = Style.of(b.region(), b.geology(), d.rng);
		switch (p.use()) {
			case HOUSE, COTTAGE -> {
				int n = new Houses(d, s).build(p.use() == Plot.Use.HOUSE);
				for (int i = 0; i < Math.min(2, n); i++) {
					d.resident(d.w / 2, 0, 1, "villager", true);
				}
			}
			case INN -> VillageParts.inn(d, s);
			case SMITHY -> VillageParts.smithy(d, s);
			case CHAPEL -> VillageParts.chapel(d, s);
			case SHOP -> VillageParts.shop(d, s);
			case BARN -> VillageParts.barn(d, s);
			case WINDMILL -> VillageParts.windmill(d, s);
			case FIELD -> VillageParts.field(d, s, b.region());
			case GARDEN -> VillageParts.garden(d, s, b.region());
			case SQUARE -> VillageParts.square(d, s, b.region());
			case CAMPUS -> {
			}
		}
		Decay.lived(d.plan, d.rng);
	}
}
