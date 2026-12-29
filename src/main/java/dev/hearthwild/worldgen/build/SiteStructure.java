package dev.hearthwild.worldgen.build;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Plot;
import dev.hearthwild.landscape.Site;
import dev.hearthwild.landscape.SiteKind;
import dev.hearthwild.landscape.Sites;
import dev.hearthwild.worldgen.HearthwildGenerator;
import java.lang.ref.WeakReference;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureType;

/** One kind of settlement or building complex, assembled from the plots its site laid out. */
public final class SiteStructure extends Structure {
	private static final Codec<SiteKind> KIND = Codec.STRING.xmap(SiteStructure::kind, k -> k.id);
	public static final MapCodec<SiteStructure> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
		settingsCodec(i), KIND.fieldOf("kind").forGetter(s -> s.kind)
	).apply(i, SiteStructure::new));
	public static final StructureType<SiteStructure> TYPE = () -> CODEC;
	private static final Map<Long, WeakReference<Landscape>> ACTIVE = new ConcurrentHashMap<>();

	private final SiteKind kind;

	private SiteStructure(StructureSettings settings, SiteKind kind) {
		super(settings);
		this.kind = kind;
	}

	private static SiteKind kind(String id) {
		for (SiteKind k : SiteKind.values()) {
			if (k.id.equals(id)) {
				return k;
			}
		}
		throw new IllegalArgumentException("Unknown site kind " + id);
	}

	/** Makes the landscape of a running level available to structure placement, which only knows the seed. */
	public static void activate(Landscape land) {
		ACTIVE.values().removeIf(r -> r.get() == null);
		ACTIVE.put(land.seed, new WeakReference<>(land));
	}

	static Landscape landscape(long seed) {
		WeakReference<Landscape> r = ACTIVE.get(seed);
		return r == null ? null : r.get();
	}

	@Override
	protected Optional<GenerationStub> findGenerationPoint(GenerationContext ctx) {
		if (!(ctx.chunkGenerator() instanceof HearthwildGenerator g) || g.landscape() == null) {
			return Optional.empty();
		}
		int x = ctx.chunkPos().getMiddleBlockX(), z = ctx.chunkPos().getMiddleBlockZ();
		Site site = g.landscape().sites().inCell(Sites.cell(x), Sites.cell(z));
		if (site == null || site.kind != kind || site.x >> 4 != ctx.chunkPos().x || site.z >> 4 != ctx.chunkPos().z) {
			return Optional.empty();
		}
		return Optional.of(new GenerationStub(new BlockPos(site.x, site.y, site.z), pieces -> {
			if (kind == SiteKind.VILLAGE) {
				pieces.addPiece(new StreetPiece(site));
			}
			for (Plot p : site.plots()) {
				pieces.addPiece(new PlotPiece(site, p));
			}
		}));
	}

	@Override
	public StructureType<?> type() {
		return TYPE;
	}
}
