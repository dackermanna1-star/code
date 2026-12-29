package dev.hearthwild.worldgen.build;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.SiteKind;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;

/** Starts the game's registries once for tests that need real blocks. */
final class Game {
	private static boolean ready;

	private Game() {
	}

	static synchronized void start() {
		if (!ready) {
			ready = true;
			SharedConstants.tryDetectVersion();
			Bootstrap.bootStrap();
			new Hearthwild().onInitialize();
		}
	}

	/** A lot of the size this kind of site really gets. */
	static PlotPiece.Brief campus(SiteKind kind, Region region, int facing, long seed) {
		boolean turned = (facing & 1) == 1;
		int hx = turned ? kind.halfDepth : kind.halfWidth, hz = turned ? kind.halfWidth : kind.halfDepth;
		return new PlotPiece.Brief(kind, new Plot(Plot.Use.CAMPUS, 1000, 2000, 1000 + 2 * hx - 1, 2000 + 2 * hz - 1, 80, facing, seed), region, Geology.values()[(int) Math.floorMod(seed, Geology.values().length)]);
	}

	static PlotPiece.Brief lot(Plot.Use use, int across, int deep, Region region, int facing, long seed) {
		boolean turned = (facing & 1) == 1;
		int w = turned ? deep : across, d = turned ? across : deep;
		return new PlotPiece.Brief(SiteKind.VILLAGE, new Plot(use, 1000, 2000, 1000 + w - 1, 2000 + d - 1, 80, facing, seed), region, Geology.values()[(int) Math.floorMod(seed, Geology.values().length)]);
	}
}
