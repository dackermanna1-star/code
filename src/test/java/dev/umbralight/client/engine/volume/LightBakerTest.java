package dev.umbralight.client.engine.volume;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.ByteBuffer;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import net.minecraft.SharedConstants;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.core.WritableRegistry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.tags.TagLoader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.PalettedContainer;
import net.minecraft.world.level.chunk.Strategy;
import net.minecraft.world.level.material.Fluid;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Runs the real baker thread on small block scenes and looks at the light it computes. */
class LightBakerTest {
	/** Sections per axis. Blocks from 0 to 47 can be used. */
	private static final int SIZE = 3;

	private final Map<BlockPos, BlockState> blocks = new HashMap<>();
	private final Map<Long, float[]> light = new HashMap<>();
	private final Map<Long, byte[]> voxels = new HashMap<>();
	private LightBaker baker;
	private int results;

	@BeforeAll
	static void loadGameData() {
		SharedConstants.tryDetectVersion();
		Bootstrap.bootStrap();
		try (MultiPackResourceManager resources = new MultiPackResourceManager(PackType.SERVER_DATA, List.of(ServerPacksSource.createVanillaPackSource()))) {
			TagLoader.loadTagsForRegistry(resources, (WritableRegistry<Block>) BuiltInRegistries.BLOCK);
			TagLoader.loadTagsForRegistry(resources, (WritableRegistry<Fluid>) BuiltInRegistries.FLUID);
			BuiltInRegistries.BLOCK.freeze();
			BuiltInRegistries.FLUID.freeze();
		}
	}

	@BeforeEach
	void start() {
		this.baker = new LightBaker(SIZE, SIZE, SIZE, true);
		this.baker.focus(1, 1, 1);
	}

	@AfterEach
	void stop() {
		this.baker.close();
	}

	private void set(int x, int y, int z, Block block) {
		this.blocks.put(new BlockPos(x, y, z), block.defaultBlockState());
	}

	private void fill(int x0, int y0, int z0, int x1, int y1, int z1, Block block) {
		BlockPos.betweenClosed(x0, y0, z0, x1, y1, z1).forEach(pos -> this.set(pos.getX(), pos.getY(), pos.getZ(), block));
	}

	private void submit(int sx, int sy, int sz) {
		PalettedContainer<BlockState> states = new PalettedContainer<>(
			Blocks.AIR.defaultBlockState(), Strategy.createForBlockStates(Block.BLOCK_STATE_REGISTRY)
		);
		this.blocks.forEach((pos, state) -> {
			if (pos.getX() >> 4 == sx && pos.getY() >> 4 == sy && pos.getZ() >> 4 == sz) {
				states.set(pos.getX() & 15, pos.getY() & 15, pos.getZ() & 15, state);
			}
		});
		this.baker.submit(SectionPos.asLong(sx, sy, sz), states);
	}

	private void submitAll() {
		for (int i = 0; i < SIZE * SIZE * SIZE; i++) {
			this.submit(i % SIZE, i / SIZE % SIZE, i / SIZE / SIZE);
		}
	}

	/** Waits for the baker and collects its results. Returns how many there were. */
	private int finish() throws InterruptedException {
		this.results = 0;
		long limit = System.nanoTime() + 30_000_000_000L;
		while (true) {
			boolean idle = this.baker.isIdle();
			LightBaker.Result result;
			while ((result = this.baker.poll()) != null) {
				this.results++;
				if (result.color() != null) {
					this.light.put(result.key(), decode(result.color()));
				}
				if (result.voxels() != null) {
					byte[] copy = new byte[SectionVoxels.VOLUME * 2];
					result.voxels().get(0, copy);
					this.voxels.put(result.key(), copy);
				}
				this.baker.recycle(result);
			}
			if (idle) {
				return this.results;
			}
			assertTrue(System.nanoTime() < limit, "the baker did not finish");
			Thread.sleep(1);
		}
	}

	private static float[] decode(ByteBuffer color) {
		float[] out = new float[SectionVoxels.VOLUME * 4];
		for (int i = 0; i < out.length; i++) {
			out[i] = Float.float16ToFloat(color.getShort(i * 2));
		}
		return out;
	}

	private float red(int x, int y, int z) {
		float[] section = this.light.get(SectionPos.asLong(x >> 4, y >> 4, z >> 4));
		assertNotNull(section, "section was never lit");
		return section[SectionVoxels.index(x & 15, y & 15, z & 15) * 4];
	}

	@Test
	void torchFallsOffSmoothlyAndCrossesSectionBorders() throws InterruptedException {
		this.set(24, 24, 24, Blocks.TORCH);
		this.submitAll();
		this.finish();
		float previous = this.red(25, 24, 24);
		assertTrue(previous > 0.5F, "bright next to the torch");
		for (int x = 26; x < 38; x++) {
			float now = this.red(x, 24, 24);
			assertTrue(now < previous, "light must fall with distance at " + x);
			previous = now;
		}
		assertTrue(this.red(34, 24, 24) > 0.0F, "light crosses into the next section");
		assertEquals(this.red(20, 24, 24), this.red(28, 24, 24), 0.02F, "light is symmetric");
	}

	@Test
	void wallsCastShadowsAndReflectLight() throws InterruptedException {
		this.set(24, 24, 24, Blocks.TORCH);
		this.fill(27, 16, 16, 27, 32, 32, Blocks.STONE);
		this.submitAll();
		this.finish();
		float open = this.red(20, 24, 24);
		float shadow = this.red(29, 24, 24);
		assertTrue(shadow < open * 0.1F, "behind the wall it is dark: " + shadow + " against " + open);
		float besideWall = this.red(26, 24, 24);
		float mirrored = this.red(22, 24, 24);
		assertTrue(besideWall > mirrored, "the wall reflects light: " + besideWall + " against " + mirrored);
		assertTrue(besideWall < mirrored * 2.0F, "a wall cannot reflect more light than it receives");
	}

	@Test
	void removingTheTorchRestoresDarkness() throws InterruptedException {
		this.fill(16, 16, 16, 31, 16, 31, Blocks.STONE);
		this.set(24, 17, 24, Blocks.TORCH);
		this.submitAll();
		this.finish();
		assertTrue(this.red(20, 17, 24) > 0.05F);
		this.blocks.remove(new BlockPos(24, 17, 24));
		this.submit(1, 1, 1);
		this.finish();
		for (int x = 0; x < 48; x++) {
			assertEquals(0.0F, this.red(x, 17, 24), "no light may remain at " + x);
		}
	}

	@Test
	void incrementalUpdatesMatchAFullBake() throws InterruptedException {
		this.lavaCave();
		this.submitAll();
		this.finish();
		this.fill(20, 17, 30, 28, 22, 30, Blocks.STONE);
		this.set(24, 20, 29, Blocks.TORCH);
		this.submit(1, 1, 1);
		this.finish();
		Map<Long, float[]> incremental = new HashMap<>(this.light);
		Map<Long, byte[]> incrementalVoxels = new HashMap<>(this.voxels);

		this.stop();
		this.start();
		this.submitAll();
		this.finish();
		this.light.forEach((key, full) -> {
			float[] partial = incremental.get(key);
			for (int i = 0; i < full.length; i++) {
				assertEquals(full[i], partial[i], 0.012F + 0.04F * full[i], "light differs in " + SectionPos.of(key) + " at " + i);
			}
		});
		this.voxels.forEach((key, full) -> org.junit.jupiter.api.Assertions.assertArrayEquals(full, incrementalVoxels.get(key)));
	}

	@Test
	void changesThatDoNotAffectLightCostNothing() throws InterruptedException {
		this.lavaCave();
		this.submitAll();
		this.finish();
		this.set(24, 15, 24, Blocks.DIRT);
		this.submit(1, 0, 1);
		assertEquals(0, this.finish(), "dirt instead of stone changes no light");
	}

	private void lavaCave() {
		this.fill(0, 0, 0, 47, 15, 47, Blocks.STONE);
		this.fill(0, 26, 0, 47, 27, 47, Blocks.NETHERRACK);
		this.fill(4, 15, 4, 43, 15, 43, Blocks.LAVA);
		this.fill(18, 15, 18, 30, 16, 30, Blocks.STONE);
	}

	@Test
	void updateCostStaysSmall() throws InterruptedException {
		this.lavaCave();
		this.measure("lava cave", 24, 18, 24);
		this.stop();
		this.start();
		this.blocks.clear();
		this.fill(0, 0, 0, 47, 47, 47, Blocks.STONE);
		this.fill(4, 16, 20, 43, 20, 25, Blocks.AIR);
		for (int x = 6; x < 44; x += 9) {
			this.set(x, 18, 20, Blocks.WALL_TORCH);
		}
		this.measure("torch-lit mine", 24, 17, 25);
	}

	private void measure(String scene, int x, int y, int z) throws InterruptedException {
		this.submitAll();
		this.finish();
		System.out.println("COST " + scene + ", all: " + this.baker.statistics());
		for (int round = 0; round < 8; round++) {
			long start = System.nanoTime();
			this.set(x, y, z, round % 2 == 0 ? Blocks.STONE : Blocks.AIR);
			this.submit(x >> 4, y >> 4, z >> 4);
			int count = this.finish();
			System.out.printf("COST %s, one block: %.1f ms, %d results%n", scene, (System.nanoTime() - start) / 1.0E6, count);
		}
	}
}
