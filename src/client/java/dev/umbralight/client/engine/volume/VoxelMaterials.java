package dev.umbralight.client.engine.volume;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

import it.unimi.dsi.fastutil.longs.Long2IntOpenHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LiquidBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.VoxelShape;

import dev.umbralight.client.engine.LightSources;
import dev.umbralight.client.gl.FrameUniforms;

/**
 * Optical properties of every block state, resolved on first use and cached by state id.
 *
 * <p>Block shapes are reduced to at most two boxes and shared through a small table, so slabs, stairs, doors, fences and
 * modded shapes cast shadows of their true outline. Confined to the baker thread, except for the shape table snapshot.
 */
final class VoxelMaterials {
	/** Codes below this are empty voxels, whose code is the distance to the nearest occluder. */
	static final int FIRST_SHAPE_CODE = 16;
	static final int CODE_FULL = FIRST_SHAPE_CODE;
	static final int CODE_LEAVES = FIRST_SHAPE_CODE + 1;
	private static final int FULL_BOX = 0x21080000;
	private static final int UNRESOLVED = Integer.MIN_VALUE;

	/** Published copy of the shape table: two packed boxes per shape. */
	record ShapeTable(int[] boxes, int count) {
	}

	private final LightSources sources = LightSources.get();
	/** Bits 0-7 voxel code, 8-15 glow, 16-23 map colour id, 24-30 emitter index. */
	private final int[] states;
	private final List<LightSources.Emission> emitters = new ArrayList<>();
	private final float[] opacity = new float[256];
	private final int[] boxes = new int[FrameUniforms.MAX_SHAPES * 2];
	private final Long2IntOpenHashMap shapeIds = new Long2IntOpenHashMap();
	private int shapeCount = 2;
	private volatile ShapeTable published;

	VoxelMaterials() {
		this.states = new int[Block.BLOCK_STATE_REGISTRY.size()];
		Arrays.fill(this.states, UNRESOLVED);
		this.emitters.add(null);
		this.shapeIds.defaultReturnValue(-1);
		this.boxes[0] = FULL_BOX;
		this.boxes[2] = FULL_BOX;
		this.opacity[CODE_FULL] = 1.0F;
		this.opacity[CODE_LEAVES] = 0.45F;
		this.publish();
	}

	private void publish() {
		this.published = new ShapeTable(this.boxes.clone(), this.shapeCount);
	}

	ShapeTable shapes() {
		return this.published;
	}

	static int code(int material) {
		return material & 255;
	}

	static int glow(int material) {
		return material >> 8 & 255;
	}

	static int mapColor(int material) {
		return material >> 16 & 255;
	}

	static int emitter(int material) {
		return material >> 24 & 127;
	}

	LightSources.Emission emission(int index) {
		return this.emitters.get(index);
	}

	float[] opacityTable() {
		return this.opacity;
	}

	int of(BlockState state) {
		int id = Block.getId(state);
		if (id >= this.states.length) {
			return 0;
		}
		int material = this.states[id];
		if (material == UNRESOLVED) {
			material = this.resolve(state);
			this.states[id] = material;
		}
		return material;
	}

	private int resolve(BlockState state) {
		if (state.isAir()) {
			return 0;
		}
		int code;
		int color;
		try {
			code = this.shapeCode(state);
			color = state.getMapColor(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).id;
		} catch (RuntimeException e) {
			// Some modded blocks need a real level to answer. Fall back to what the state itself knows.
			code = state.canOcclude() ? CODE_FULL : 0;
			color = 0;
		}
		int glow = 0;
		int emitter = 0;
		LightSources.Emission emission = this.sources.ofBlock(state);
		if (emission != null) {
			glow = this.glowOf(state);
			emitter = this.emitters.indexOf(emission);
			if (emitter < 0) {
				if (this.emitters.size() < 128) {
					emitter = this.emitters.size();
					this.emitters.add(emission);
				} else {
					emitter = 1;
				}
			}
		}
		return code | glow << 8 | color << 16 | emitter << 24;
	}

	/** 255 marks blocks that glow all over. Lower values only light up the bright parts of the texture. */
	private int glowOf(BlockState state) {
		FluidState fluid = state.getFluidState();
		if (fluid.is(FluidTags.LAVA) || state.is(BlockTags.FIRE) || state.is(Blocks.NETHER_PORTAL)) {
			return 255;
		}
		return (int) (240.0F * Math.min(1.0F, 0.35F + state.getLightEmission() / 15.0F * 0.7F));
	}

	private int shapeCode(BlockState state) {
		if (state.getBlock() instanceof LiquidBlock) {
			return 0;
		}
		if (state.is(BlockTags.LEAVES)) {
			return CODE_LEAVES;
		}
		if (state.isSolidRender()) {
			return CODE_FULL;
		}
		if (state.getSoundType() == SoundType.GLASS && !state.is(Blocks.TINTED_GLASS)) {
			return 0;
		}
		VoxelShape collision = state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
		if (collision.isEmpty()) {
			return 0;
		}
		VoxelShape shape = state.getShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
		List<AABB> parts = new ArrayList<>(shape.isEmpty() ? collision.toAabbs() : shape.toAabbs());
		parts.sort(Comparator.comparingDouble(VoxelMaterials::volume).reversed());
		int first = parts.isEmpty() ? 0 : pack(parts.get(0));
		int second = parts.size() < 2 ? 0 : pack(parts.get(1));
		double solid = parts.stream().limit(2).mapToDouble(VoxelMaterials::volume).sum();
		// Lamps must not be boxed in by their own housing, and slivers such as carpets are not worth a shadow ray.
		if (first == 0 || solid < 0.03 || state.getLightEmission() > 0 && solid < 0.9) {
			return 0;
		}
		if (!state.canOcclude() && solid > 0.95 && state.getLightBlock() < 15) {
			return 0; // ice, slime, honey and other see-through cubes
		}
		if (first == FULL_BOX) {
			return CODE_FULL;
		}
		return this.shapeId(first, second, solid);
	}

	private int shapeId(int first, int second, double solid) {
		long key = (long) first << 32 | second & 0xFFFFFFFFL;
		int existing = this.shapeIds.get(key);
		if (existing >= 0) {
			return existing;
		}
		if (this.shapeCount >= FrameUniforms.MAX_SHAPES) {
			return solid > 0.5 ? CODE_FULL : 0;
		}
		int shape = this.shapeCount++;
		int code = FIRST_SHAPE_CODE + shape;
		this.boxes[shape * 2] = first;
		this.boxes[shape * 2 + 1] = second;
		this.opacity[code] = Mth.clamp((float) Math.pow(solid, 0.6), 0.0F, 0.92F);
		this.shapeIds.put(key, code);
		this.publish();
		return code;
	}

	private static double volume(AABB box) {
		return box.getXsize() * box.getYsize() * box.getZsize();
	}

	/** Six 5-bit coordinates in sixteenths of a block. Returns 0 for boxes that vanish at that resolution. */
	static int pack(AABB box) {
		int x0 = quantize(box.minX);
		int y0 = quantize(box.minY);
		int z0 = quantize(box.minZ);
		int x1 = quantize(box.maxX);
		int y1 = quantize(box.maxY);
		int z1 = quantize(box.maxZ);
		if (x1 <= x0 || y1 <= y0 || z1 <= z0) {
			return 0;
		}
		return x0 | y0 << 5 | z0 << 10 | x1 << 15 | y1 << 20 | z1 << 25;
	}

	private static int quantize(double coordinate) {
		return Mth.clamp((int) Math.round(coordinate * 16.0), 0, 16);
	}
}
