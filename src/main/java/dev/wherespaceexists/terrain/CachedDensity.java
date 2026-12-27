package dev.wherespaceexists.terrain;

import net.minecraft.util.KeyDispatchDataCodec;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;

/**
 * Replaces the game's cache markers with real "remember the last position" caches.
 *
 * <p>Outside a NoiseChunk those markers do nothing, so every spline re-evaluates the same continent, erosion and ridge
 * noise many times over. Restoring the caching is what makes sampling a whole planet affordable. Instances hold state
 * and must never be shared between threads.
 */
final class CachedDensity implements DensityFunction {
	private final DensityFunction wrapped;
	private final boolean ignoreY;
	private int lastX = Integer.MIN_VALUE;
	private int lastY = Integer.MIN_VALUE;
	private int lastZ = Integer.MIN_VALUE;
	private double lastValue;

	private CachedDensity(DensityFunction wrapped, boolean ignoreY) {
		this.wrapped = wrapped;
		this.ignoreY = ignoreY;
	}

	/** Returns a visitor that builds one private, cached copy of a density function tree. */
	static Visitor visitor() {
		return new Visitor() {
			private final java.util.Map<DensityFunction, DensityFunction> done = new java.util.HashMap<>();

			@Override
			public DensityFunction apply(DensityFunction function) {
				return this.done.computeIfAbsent(function, CachedDensity::wrap);
			}
		};
	}

	private static DensityFunction wrap(DensityFunction function) {
		if (function instanceof DensityFunctions.HolderHolder holder) {
			return holder.function().value();
		}
		if (function instanceof DensityFunctions.MarkerOrMarked marker) {
			return switch (marker.type()) {
				case FlatCache, Cache2D -> new CachedDensity(marker.wrapped(), true);
				case CacheOnce, CacheAllInCell, Interpolated -> new CachedDensity(marker.wrapped(), false);
			};
		}
		return function;
	}

	@Override
	public double compute(FunctionContext context) {
		int x = context.blockX();
		int y = this.ignoreY ? 0 : context.blockY();
		int z = context.blockZ();
		if (x != this.lastX || y != this.lastY || z != this.lastZ) {
			this.lastValue = this.wrapped.compute(context);
			this.lastX = x;
			this.lastY = y;
			this.lastZ = z;
		}
		return this.lastValue;
	}

	@Override
	public void fillArray(double[] values, ContextProvider provider) {
		provider.fillAllDirectly(values, this);
	}

	@Override
	public DensityFunction mapAll(Visitor visitor) {
		return visitor.apply(new CachedDensity(this.wrapped.mapAll(visitor), this.ignoreY));
	}

	@Override
	public double minValue() {
		return this.wrapped.minValue();
	}

	@Override
	public double maxValue() {
		return this.wrapped.maxValue();
	}

	@Override
	public KeyDispatchDataCodec<? extends DensityFunction> codec() {
		throw new UnsupportedOperationException("Runtime-only density function");
	}
}
