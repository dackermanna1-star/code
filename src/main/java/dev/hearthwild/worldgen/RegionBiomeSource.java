package dev.hearthwild.worldgen;

import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.hearthwild.Hearthwild;
import dev.hearthwild.landscape.Column;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Noise;
import dev.hearthwild.landscape.Region;
import java.util.List;
import java.util.stream.Stream;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderGetter;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.RegistryOps;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.biome.Climate;

/** Reads biomes from the landscape, plus the vanilla cave biomes underground. */
public final class RegionBiomeSource extends BiomeSource {
	public static final MapCodec<RegionBiomeSource> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(RegistryOps.retrieveGetter(Registries.BIOME)).apply(i, i.stable(RegionBiomeSource::new)));

	private final List<Holder<Biome>> byRegion;
	private final Holder<Biome> lush;
	private final Holder<Biome> dripstone;
	private final Holder<Biome> deepDark;
	private volatile Bound bound;

	private record Bound(Landscape land, Noise caves) {
	}

	private RegionBiomeSource(HolderGetter<Biome> biomes) {
		this.byRegion = Stream.of(Region.values()).<Holder<Biome>>map(r -> biomes.getOrThrow(key(r))).toList();
		this.lush = biomes.getOrThrow(Biomes.LUSH_CAVES);
		this.dripstone = biomes.getOrThrow(Biomes.DRIPSTONE_CAVES);
		this.deepDark = biomes.getOrThrow(Biomes.DEEP_DARK);
	}

	public static ResourceKey<Biome> key(Region r) {
		return ResourceKey.create(Registries.BIOME, r.isVanilla() ? Identifier.withDefaultNamespace(r.id) : Hearthwild.id(r.id));
	}

	void bind(Landscape land) {
		this.bound = new Bound(land, new Noise(land.seed ^ 0x5CAFEL));
	}

	@Override
	protected MapCodec<? extends BiomeSource> codec() {
		return CODEC;
	}

	@Override
	protected Stream<Holder<Biome>> collectPossibleBiomes() {
		return Stream.concat(byRegion.stream(), Stream.of(lush, dripstone, deepDark));
	}

	@Override
	public Holder<Biome> getNoiseBiome(int qx, int qy, int qz, Climate.Sampler sampler) {
		Bound b = bound;
		if (b == null) {
			return byRegion.get(Region.ROLLING_MEADOWS.ordinal());
		}
		int y = (qy << 2) + 2;
		if (y < 40) {
			double x = qx, z = qz;
			double n = b.caves.at(x / 26.0, y / 60.0, z / 26.0);
			if (y < -18 && b.caves.at(x / 40.0 + 300, z / 40.0 - 90) > 0.40) {
				return deepDark;
			}
			if (n > 0.36) {
				return lush;
			}
			if (n < -0.40) {
				return dripstone;
			}
		}
		Column c = COLUMN.get();
		b.land.natural((qx << 2) + 2, (qz << 2) + 2, c);
		return byRegion.get(c.region.ordinal());
	}

	private static final ThreadLocal<Column> COLUMN = ThreadLocal.withInitial(Column::new);

	@Override
	public void addDebugInfo(List<String> out, BlockPos pos, Climate.Sampler sampler) {
		Bound b = bound;
		if (b != null) {
			Column c = new Column();
			b.land.column(pos.getX() + 0.5, pos.getZ() + 0.5, c);
			out.add(String.format("Hearthwild %s, %s, slope to %d, river %.0f", c.region.id, c.geology, c.ground, c.reach.edge));
		}
	}
}
