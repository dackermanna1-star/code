package dev.hearthwild.worldgen.build;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.landscape.Geology;
import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.Region;
import dev.hearthwild.landscape.Rng;
import dev.hearthwild.landscape.Site;
import dev.hearthwild.landscape.SiteKind;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.Identifier;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceSerializationContext;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;

/** One lot. Its blueprint is drawn on first use, shared by all chunks it touches and redrawn from the seed if needed. */
public final class PlotPiece extends StructurePiece {
	public static final StructurePieceType TYPE = (ctx, tag) -> new PlotPiece(tag);

	/** Everything a building needs to know; the blueprint is a pure function of this. */
	public record Brief(SiteKind kind, Plot plot, Region region, Geology geology) {
	}

	private static final int KEPT = 20;
	private static final Map<Brief, CompletableFuture<Blueprint>> PLANS = new LinkedHashMap<>(32, 0.75F, true);

	private final Brief brief;

	PlotPiece(Site site, Plot plot) {
		this(new Brief(site.kind, plot, site.region, site.geology));
	}

	private PlotPiece(Brief brief) {
		super(TYPE, 0, bounds(brief));
		this.brief = brief;
	}

	private PlotPiece(CompoundTag tag) {
		super(TYPE, tag);
		int[] a = tag.getIntArray("plot").orElseThrow();
		this.brief = new Brief(SiteKind.valueOf(tag.getStringOr("kind", "VILLAGE")),
			new Plot(Plot.Use.valueOf(tag.getStringOr("use", "GARDEN")), a[0], a[1], a[2], a[3], a[4], a[5], tag.getLongOr("seed", 0)),
			Region.valueOf(tag.getStringOr("region", "ROLLING_MEADOWS")), Geology.valueOf(tag.getStringOr("geology", "GRANITE")));
	}

	private static BoundingBox bounds(Brief b) {
		Plot p = b.plot;
		int m = Builders.margin(b);
		return new BoundingBox(p.x0() - m, p.y() - Builders.depth(b), p.z0() - m, p.x1() + m, p.y() + Builders.height(b), p.z1() + m);
	}

	@Override
	protected void addAdditionalSaveData(StructurePieceSerializationContext ctx, CompoundTag tag) {
		Plot p = brief.plot;
		tag.putString("kind", brief.kind.name());
		tag.putString("use", p.use().name());
		tag.putString("region", brief.region.name());
		tag.putString("geology", brief.geology.name());
		tag.putIntArray("plot", new int[] {p.x0(), p.z0(), p.x1(), p.z1(), p.y(), p.facing()});
		tag.putLong("seed", p.seed());
	}

	/** Draws a building without placing it. */
	public static Blueprint draw(Brief brief) {
		Plot p = brief.plot;
		BoundingBox b = bounds(brief);
		Blueprint plan = new Blueprint(b.minX(), b.minY(), b.minZ(), b.maxX(), b.maxY(), b.maxZ());
		plan.ground = p.y();
		Draft d = Draft.root(plan, new Rng(p.seed()), p.x0(), p.z0(), p.x1(), p.z1(), p.y(), p.facing());
		Builders.build(d, brief);
		return plan;
	}

	private static Blueprint plan(Brief brief) {
		CompletableFuture<Blueprint> mine = null;
		CompletableFuture<Blueprint> f;
		synchronized (PLANS) {
			f = PLANS.get(brief);
			if (f == null) {
				f = mine = new CompletableFuture<>();
				PLANS.put(brief, f);
				if (PLANS.size() > KEPT) {
					var it = PLANS.values().iterator();
					it.next();
					it.remove();
				}
			}
		}
		if (mine != null) {
			// The thread that claimed the plan draws it; it never waits for another plan, so this cannot deadlock.
			try {
				mine.complete(draw(brief));
			} catch (Throwable t) {
				synchronized (PLANS) {
					PLANS.remove(brief, mine);
				}
				mine.completeExceptionally(t);
			}
		}
		return f.join();
	}

	@Override
	public void postProcess(WorldGenLevel level, StructureManager structures, ChunkGenerator generator, RandomSource random, BoundingBox box, ChunkPos chunk, BlockPos origin) {
		Blueprint plan;
		try {
			plan = plan(brief);
		} catch (RuntimeException e) {
			Hearthwild.LOG.error("Could not draw {} at {}", brief.plot.use(), origin, e);
			return;
		}
		BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
		int x0 = Math.max(plan.x0, box.minX()), x1 = Math.min(plan.x0 + plan.w - 1, box.maxX());
		int z0 = Math.max(plan.z0, box.minZ()), z1 = Math.min(plan.z0 + plan.d - 1, box.maxZ());
		for (Blueprint.Footing f : plan.footings) {
			if (f.x() >= x0 && f.x() <= x1 && f.z() >= z0 && f.z() <= z1) {
				for (int y = f.y(), n = 0; n < 24; y--, n++) {
					BlockState old = level.getBlockState(p.set(f.x(), y, f.z()));
					if (n > 0 && old.isSolidRender()) {
						break;
					}
					level.setBlock(p, f.state(), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
				}
			}
		}
		for (int x = x0; x <= x1; x++) {
			for (int z = z0; z <= z1; z++) {
				for (int y = plan.y0; y < plan.y0 + plan.h; y++) {
					BlockState s = plan.get(x, y, z);
					if (s == null) {
						continue;
					}
					p.set(x, y, z);
					if (s.isAir() && level.getBlockState(p).isAir()) {
						continue;
					}
					level.setBlock(p, s, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
					if (Blueprint.joins(s)) {
						level.getChunk(p).markPosForPostprocessing(p);
					} else if (!s.getFluidState().isEmpty()) {
						level.scheduleTick(p.immutable(), s.getFluidState().getType(), 0);
					}
				}
			}
		}
		for (Blueprint.Fitting f : plan.fittings) {
			if (f.x() >= x0 && f.x() <= x1 && f.z() >= z0 && f.z() <= z1) {
				BlockEntity be = level.getBlockEntity(p.set(f.x(), f.y(), f.z()));
				if (be != null) {
					f.setup().accept(be);
				}
			}
		}
		for (Blueprint.Resident r : plan.residents) {
			int rx = (int) Math.floor(r.x()), rz = (int) Math.floor(r.z());
			if (rx >= x0 && rx <= x1 && rz >= z0 && rz <= z1) {
				spawn(level, r);
			}
		}
	}

	private static void spawn(WorldGenLevel level, Blueprint.Resident r) {
		var type = BuiltInRegistries.ENTITY_TYPE.getValue(Identifier.withDefaultNamespace(r.type()));
		Entity e = type.create(level.getLevel(), EntitySpawnReason.STRUCTURE);
		if (e == null) {
			return;
		}
		e.snapTo(r.x(), r.y(), r.z(), level.getRandom().nextFloat() * 360, 0);
		if (e instanceof Mob mob) {
			if (r.settled()) {
				mob.setPersistenceRequired();
			}
			mob.finalizeSpawn(level, level.getCurrentDifficultyAt(e.blockPosition()), EntitySpawnReason.STRUCTURE, null);
		}
		level.addFreshEntityWithPassengers(e);
	}
}
