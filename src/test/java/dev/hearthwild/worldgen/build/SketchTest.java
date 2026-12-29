package dev.hearthwild.worldgen.build;

import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.LadderBlock;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.state.BlockState;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/** Prints floor plans: {@code gradlew test --tests '*SketchTest' -Psketch=13@0:5/61@0}, numbers being those of {@link BuildingTest#briefs()}. */
@EnabledIfSystemProperty(named = "sketch", matches = ".+@.+")
class SketchTest {
	@Test
	void print() {
		Game.start();
		StringBuilder s = new StringBuilder("SKETCH\n");
		for (String job : System.getProperty("sketch").split("/")) {
			String[] a = job.split("@");
			PlotPiece.Brief b = BuildingTest.briefs().get(Integer.parseInt(a[0]) - 1);
			Blueprint p = PlotPiece.draw(b);
			Walker w = new Walker(p);
			s.append("=== ").append(b).append('\n');
			for (Room r : p.rooms) {
				if (!w.reached(r)) {
					s.append("lost ").append(r.use).append(" y").append(r.d.wy(r.y) - p.ground).append(" x").append(r.d.wx(r.x0, r.z0) - p.x0).append('-').append(r.d.wx(r.x1, r.z1) - p.x0).append(" z").append(r.d.wz(r.x0, r.z0) - p.z0).append('-').append(r.d.wz(r.x1, r.z1) - p.z0).append("; ");
				}
			}
			s.append('\n');
			for (String level : a[1].split(":")) {
				if (level.startsWith("x")) {
					// A single column of cells: x, z.
					String[] q = level.substring(1).split("z");
					int x = p.x0 + Integer.parseInt(q[0]), z = p.z0 + Integer.parseInt(q[1]);
					for (int y = p.ground + 12; y >= p.ground - 24; y--) {
						s.append(level).append(" y").append(y - p.ground).append(' ').append(w.reached(x, y, z) ? "* " : "  ").append(p.isReserved(x, y, z) ? "R " : "  ").append(p.get(x, y, z)).append('\n');
					}
					continue;
				}
				int y = p.ground + Integer.parseInt(level);
				s.append("--- y ").append(level).append('\n');
				for (int z = p.z0; z < p.z0 + p.d; z++) {
					StringBuilder row = new StringBuilder();
					for (int x = p.x0; x < p.x0 + p.w; x++) {
						row.append(glyph(p.get(x, y, z), w.reached(x, y, z)));
					}
					if (!row.toString().replace('.', ' ').isBlank()) {
						s.append(String.format("%3d ", z - p.z0)).append(row.toString().stripTrailing()).append('\n');
					}
				}
			}
		}
		System.out.println(s);
	}

	private static char glyph(BlockState s, boolean reached) {
		if (reached) {
			return s != null && s.getBlock() instanceof DoorBlock ? 'D' : '.';
		}
		if (s == null) {
			return ' ';
		}
		if (s.isAir()) {
			return ',';
		}
		if (s.getBlock() instanceof StairBlock) {
			return switch (Draft.facingOf(s)) {
				case NORTH -> '^';
				case SOUTH -> 'v';
				case EAST -> '>';
				default -> '<';
			};
		}
		return s.getBlock() instanceof DoorBlock ? 'd' : s.getBlock() instanceof LadderBlock ? 'H' : s.isSolidRender() ? '#' : 'o';
	}
}
