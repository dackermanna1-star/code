package dev.criticality.test;

import com.mojang.serialization.DynamicOps;
import dev.criticality.Criticality;
import dev.criticality.block.DeviceSettings;
import dev.criticality.block.NuclearDeviceBlockEntity;
import dev.criticality.config.GameplayConfig;
import dev.criticality.detonation.Detonation;
import dev.criticality.detonation.DetonationManager;
import dev.criticality.entity.NuclearDeviceEntity;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModEntities;
import dev.criticality.registry.ModItems;
import dev.criticality.registry.ModRegistries;
import java.util.Arrays;
import java.util.function.BooleanSupplier;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.nbt.NbtOps;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;

/**
 * World effects on a real server. Every test runs in its own environment, and therefore in its own batch, and works on a
 * site of its own far away from the others.
 */
public final class ServerTests {
	private static long tickStart;
	private static long lastTickNanos;

	static {
		ServerTickEvents.START_SERVER_TICK.register(server -> tickStart = System.nanoTime());
		ServerTickEvents.END_SERVER_TICK.register(server -> lastTickNanos = System.nanoTime() - tickStart);
	}

	/** A forced area of the flat test world. Coordinates are relative to the surface at its centre. */
	private record Site(GameTestHelper helper, ServerLevel level, BlockPos center) {
		static Site prepare(GameTestHelper helper, int index, int chunks) {
			ServerLevel level = helper.getLevel();
			// Clouds of earlier tests linger for minutes.
			DetonationManager.of(level).stop(level);
			int cx = 200 + index * 64;
			for (int x = -chunks; x <= chunks; x++) {
				for (int z = -chunks; z <= chunks; z++) {
					level.setChunkForced(cx + x, 200 + z, true);
					level.getChunk(cx + x, 200 + z);
				}
			}
			int x = cx * 16 + 8;
			int z = 200 * 16 + 8;
			return new Site(helper, level, new BlockPos(x, level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z), z));
		}

		void fill(int x0, int y0, int z0, int x1, int y1, int z1, Block block) {
			for (BlockPos p : BlockPos.betweenClosed(center.offset(x0, y0, z0), center.offset(x1, y1, z1))) {
				level.setBlock(p, block.defaultBlockState(), Block.UPDATE_CLIENTS);
			}
		}

		int count(int x0, int y0, int z0, int x1, int y1, int z1, Block block) {
			int n = 0;
			for (BlockPos p : BlockPos.betweenClosed(center.offset(x0, y0, z0), center.offset(x1, y1, z1))) {
				n += level.getBlockState(p).is(block) ? 1 : 0;
			}
			return n;
		}

		Detonation detonate(ResourceKey<DetonationProfile> key, float scale, double height) {
			return DetonationManager.of(level).detonate(level, key, Vec3.atBottomCenterOf(center).add(0.0, height, 0.0), scale, null);
		}

		LivingEntity spawn(int x, int z) {
			// Survives without a player nearby and does not wander off.
			var golem = EntityType.IRON_GOLEM.spawn(level, center.offset(x, 0, z), EntitySpawnReason.COMMAND);
			golem.setNoAi(true);
			golem.setPersistenceRequired();
			return golem;
		}

		void check(boolean condition, String message) {
			helper.assertTrue(condition, Component.literal(message));
		}
	}

	@GameTest(environment = "criticality-test:destruction", maxTicks = 400, skyAccess = true)
	public void destroysTerrainInOrder(GameTestHelper helper) {
		Site site = Site.prepare(helper, 0, 6);
		// Two identical houses, one well inside the blast radius of 34 blocks and one far outside its reach.
		site.fill(10, 0, -3, 16, 4, 3, Blocks.OAK_PLANKS);
		site.fill(80, 0, -3, 86, 4, 3, Blocks.OAK_PLANKS);
		site.fill(20, 0, 20, 21, 1, 21, Blocks.BEDROCK);
		int bedrock = site.count(-20, -8, -20, 20, 0, 20, Blocks.BEDROCK);
		Detonation detonation = site.detonate(ModRegistries.DAVY_CROCKETT, 1.0F, 0.5);
		site.check(detonation != null, "detonation was refused");
		helper.succeedWhen(() -> {
			site.check(!detonation.isWorking(), "still working");
			site.check(!site.level.getBlockState(site.center.below()).is(Blocks.GRASS_BLOCK), "ground zero is untouched");
			site.check(site.count(10, 0, -3, 16, 4, 3, Blocks.OAK_PLANKS) == 0, "near house is still standing");
			site.check(site.count(80, 0, -3, 86, 4, 3, Blocks.OAK_PLANKS) == 7 * 5 * 7, "far house was damaged");
			site.check(site.count(20, 0, 20, 21, 1, 21, Blocks.BEDROCK) == 8, "bedrock was destroyed");
			site.check(site.count(-20, -8, -20, 20, 0, 20, Blocks.BEDROCK) >= bedrock, "the world floor has a hole");
			site.check(site.count(-34, -3, -34, 34, 1, 34, ModBlocks.SCORCHED_EARTH) > 50, "no scorched ground");
		});
	}

	@GameTest(environment = "criticality-test:config", maxTicks = 200, skyAccess = true)
	public void respectsConfiguration(GameTestHelper helper) {
		Site site = Site.prepare(helper, 1, 4);
		GameplayConfig config = GameplayConfig.get();
		site.fill(8, 0, -3, 12, 4, 3, Blocks.OAK_PLANKS);
		LivingEntity target = site.spawn(-12, 0);
		config.terrainDestruction = false;
		config.entityDamage = false;
		Detonation detonation = site.detonate(ModRegistries.DAVY_CROCKETT, 1.0F, 1.0);
		int limit = config.maxConcurrentDetonations;
		helper.runAfterDelay(60, () -> {
			config.maxConcurrentDetonations = 1;
			config.terrainDestruction = true;
			Detonation first = site.detonate(ModRegistries.DAVY_CROCKETT, 0.1F, 60.0);
			Detonation second = site.detonate(ModRegistries.DAVY_CROCKETT, 0.1F, 60.0);
			config.maxConcurrentDetonations = limit;
			config.entityDamage = true;
			site.check(detonation != null && !detonation.isWorking(), "a job was created although destruction is off");
			site.check(site.count(8, 0, -3, 12, 4, 3, Blocks.OAK_PLANKS) == 5 * 5 * 7, "blocks changed although destruction is off");
			site.check(target.getHealth() == target.getMaxHealth(), "entity was hurt although damage is off");
			site.check(first != null, "first detonation refused");
			site.check(second == null, "the limit of concurrent detonations was ignored");
			DetonationManager.of(site.level).stop(site.level);
			helper.succeed();
		});
	}

	@GameTest(environment = "criticality-test:shelter", maxTicks = 200, skyAccess = true)
	public void shelterAndArrivalMatter(GameTestHelper helper) {
		Site site = Site.prepare(helper, 2, 6);
		int near = 24;
		LivingEntity open = site.spawn(0, near);
		site.fill(-3, -1, -near - 3, 3, 5, -near + 3, Blocks.BEDROCK);
		site.fill(-2, 0, -near - 2, 2, 4, -near + 2, Blocks.AIR);
		LivingEntity sheltered = site.spawn(0, -near);
		// Mobs without AI do not react to pushes, items do.
		ItemEntity distant = new ItemEntity(site.level, site.center.getX() + 55.5, site.center.getY(), site.center.getZ() + 0.5, new ItemStack(Items.IRON_INGOT), 0.0, 0.0, 0.0);
		site.level.addFreshEntity(distant);
		Vec3 start = distant.position();
		site.detonate(ModRegistries.DAVY_CROCKETT, 1.0F, 6.0);
		float[] afterFlash = new float[1];
		double[] movedEarly = new double[1];
		helper.runAfterDelay(4, () -> {
			afterFlash[0] = open.getHealth();
			// At 0.2 s the front has covered roughly 36 blocks.
			movedEarly[0] = distant.position().distanceTo(start);
		});
		helper.runAfterDelay(40, () -> {
			site.check(afterFlash[0] < open.getMaxHealth(), "the flash did no damage");
			site.check(movedEarly[0] < 0.05, "the blast arrived before its front, moved " + movedEarly[0]);
			site.check(open.isDeadOrDying() || open.getHealth() < afterFlash[0], "the blast wave did no damage");
			site.check(distant.position().distanceTo(start) > 0.05, "the blast wave never arrived");
			float lost = sheltered.getMaxHealth() - sheltered.getHealth();
			site.check(lost < (open.getMaxHealth() - Math.max(open.getHealth(), 0.0F)) * 0.5F, "the bunker gave no protection, lost " + lost);
			helper.succeed();
		});
	}

	/** A live device goes off in the middle of a level tick, so its detonation is first processed at age zero. */
	@GameTest(environment = "criticality-test:flash", maxTicks = 60, skyAccess = true)
	public void flashHitsOnlyOnce(GameTestHelper helper) {
		Site site = Site.prepare(helper, 6, 5);
		LivingEntity target = site.spawn(0, 40);
		site.level.addFreshEntity(NuclearDeviceEntity.armed(site.level, site.center.above(5), ModBlocks.FAT_MAN.defaultBlockState(),
				new DeviceSettings(ModRegistries.DAVY_CROCKETT, 1.0F, 5), null));
		float[] health = {target.getHealth()};
		int[] hits = new int[1];
		int[] age = new int[1];
		helper.onEachTick(() -> {
			if (DetonationManager.of(site.level).active().isEmpty()) {
				return;
			}
			hits[0] += target.getHealth() < health[0] ? 1 : 0;
			health[0] = target.getHealth();
			// Neither the grace period after a hit nor burning may hide or fake a second flash.
			target.invulnerableTime = 0;
			target.clearFire();
			// The blast wave needs about five ticks to get here.
			if (++age[0] == 4) {
				DetonationManager.of(site.level).stop(site.level);
				site.check(hits[0] == 1, "the flash hit " + hits[0] + " times");
				helper.succeed();
			}
		});
	}

	@GameTest(environment = "criticality-test:persistence", maxTicks = 100, skyAccess = true)
	public void survivesRestart(GameTestHelper helper) {
		Site site = Site.prepare(helper, 3, 3);
		Detonation detonation = site.detonate(ModRegistries.LITTLE_BOY, 0.4F, 8.0);
		waitUntil(helper, 60, () -> !detonation.describeProgress().equals("-") && !detonation.describeProgress().equals("0%"), () -> {
			DynamicOps<Tag> ops = site.level.registryAccess().createSerializationContext(NbtOps.INSTANCE);
			Tag saved = Detonation.CODEC.encodeStart(ops, detonation).getOrThrow();
			Detonation loaded = Detonation.CODEC.parse(ops, saved).getOrThrow();
			site.check(loaded.info().equals(detonation.info()), "detonation info changed: " + loaded.info());
			site.check(Detonation.CODEC.encodeStart(ops, loaded).getOrThrow().equals(saved), "progress was lost: " + saved);
			site.check(loaded.isWorking(), "a resumed detonation must continue");
			DetonationManager.of(site.level).stop(site.level);
			site.check(DetonationManager.of(site.level).active().isEmpty(), "stop left detonations behind");
			helper.succeed();
		});
	}

	@GameTest(environment = "criticality-test:device", maxTicks = 200, skyAccess = true)
	public void redstoneArmsDevice(GameTestHelper helper) {
		Site site = Site.prepare(helper, 4, 3);
		BlockPos pos = site.center.above(2);
		site.fill(0, 1, 0, 0, 1, 0, Blocks.STONE);
		site.level.setBlockAndUpdate(pos, ModBlocks.FAT_MAN.defaultBlockState());
		site.check(site.level.getBlockEntity(pos) instanceof NuclearDeviceBlockEntity, "no block entity");
		NuclearDeviceBlockEntity device = (NuclearDeviceBlockEntity) site.level.getBlockEntity(pos);
		site.check(device.settings().profile().equals(ModRegistries.FAT_MAN), "wrong default profile");
		device.setSettings(new DeviceSettings(ModRegistries.DAVY_CROCKETT, 0.25F, 30));
		site.level.setBlockAndUpdate(pos.east(), Blocks.REDSTONE_BLOCK.defaultBlockState());
		site.check(site.level.getBlockState(pos).isAir(), "the block did not turn into a live device");
		var live = site.level.getEntities(ModEntities.DEVICE, new AABB(pos).inflate(3.0), e -> true);
		site.check(live.size() == 1 && live.getFirst().fuse() == 30, "expected one live device with the configured fuse");
		helper.runAfterDelay(20, () -> site.check(DetonationManager.of(site.level).active().isEmpty(), "went off too early"));
		helper.runAfterDelay(45, () -> {
			var active = DetonationManager.of(site.level).active();
			site.check(active.size() == 1, "expected one detonation, found " + active.size());
			site.check(active.getFirst().info().profile().equals(ModRegistries.DAVY_CROCKETT) && active.getFirst().info().scale() == 0.25F, "settings were not applied");
			site.check(live.getFirst().isRemoved(), "the device is still there");
			DetonationManager.of(site.level).stop(site.level);
			helper.succeed();
		});
	}

	/** Link, walk away, click: must work although nobody is near enough to keep the device's chunk loaded. */
	@GameTest(environment = "criticality-test:detonator", maxTicks = 6400)
	public void detonatorWorksFromAfar(GameTestHelper helper) {
		ServerLevel level = helper.getLevel();
		DetonationManager.of(level).stop(level);
		BlockPos pos = new BlockPos(20_008, level.getMinY() + 8, 20_008);
		level.setBlockAndUpdate(pos, ModBlocks.LITTLE_BOY.defaultBlockState());
		((NuclearDeviceBlockEntity) level.getBlockEntity(pos)).setSettings(new DeviceSettings(ModRegistries.DAVY_CROCKETT, 0.25F, 60));
		Player player = helper.makeMockPlayer(GameType.CREATIVE);
		ItemStack detonator = new ItemStack(ModItems.DETONATOR);
		player.setItemInHand(InteractionHand.MAIN_HAND, detonator);
		// Unlinked: nothing happens.
		detonator.use(level, player, InteractionHand.MAIN_HAND);
		helper.assertTrue(level.getBlockState(pos).is(ModBlocks.LITTLE_BOY), Component.literal("an unlinked detonator did something"));
		detonator.useOn(new UseOnContext(player, InteractionHand.MAIN_HAND, new BlockHitResult(Vec3.atCenterOf(pos), Direction.UP, pos, false)));
		helper.assertTrue(detonator.has(ModItems.LINKED_DEVICE), Component.literal("the detonator was not linked"));
		// Long enough for the chunk to unload again.
		helper.runAfterDelay(100, () -> {
			helper.assertTrue(level.getChunkSource().getChunkNow(pos.getX() >> 4, pos.getZ() >> 4) == null, Component.literal("test setup: chunk is still loaded"));
			detonator.use(level, player, InteractionHand.MAIN_HAND);
			// Test servers do not pace their ticks, so this is a few seconds of chunk generation at most.
			waitUntil(helper, 6000, () -> DetonationManager.of(level).active().stream().anyMatch(d -> d.info().profile().equals(ModRegistries.DAVY_CROCKETT)), () -> {
				DetonationManager.of(level).stop(level);
				helper.succeed();
			});
		});
	}

	@GameTest(environment = "criticality-test:drop", maxTicks = 200, skyAccess = true)
	public void airDropBurstsAtHeight(GameTestHelper helper) {
		Site site = Site.prepare(helper, 7, 3);
		Vec3 from = Vec3.atBottomCenterOf(site.center).add(0.0, 60.0, 0.0);
		site.level.addFreshEntity(NuclearDeviceEntity.dropped(site.level, from, ModBlocks.LITTLE_BOY.defaultBlockState(),
				new DeviceSettings(ModRegistries.DAVY_CROCKETT, 0.25F, 100), 20.0F, null));
		waitUntil(helper, 160, () -> DetonationManager.of(site.level).active().stream().anyMatch(d -> d.info().burstPoint().distanceTo(from) < 80.0), () -> {
			Detonation detonation = DetonationManager.of(site.level).active().getLast();
			float height = detonation.info().burstHeight();
			site.check(height > 17.0F && height < 22.5F, "burst at " + height + " instead of 20 blocks");
			DetonationManager.of(site.level).stop(site.level);
			helper.succeed();
		});
	}

	/** The largest device at full size must not stall the server. Prints the figures quoted in the documentation. */
	@GameTest(environment = "criticality-test:budget", maxTicks = 1200, skyAccess = true)
	public void largestDeviceStaysInBudget(GameTestHelper helper) {
		Site site = Site.prepare(helper, 5, 9);
		float budget = GameplayConfig.get().destructionBudgetMs;
		Detonation detonation = site.detonate(ModRegistries.TSAR_BOMBA, 1.0F, 30.0);
		long[] samples = new long[1200];
		int[] n = new int[1];
		int[] skipped = new int[1];
		helper.onEachTick(() -> {
			// The first ticks still contain the generation of the test site.
			if (skipped[0]++ < 3) {
				return;
			}
			if (detonation.isWorking()) {
				samples[n[0]++] = lastTickNanos;
			} else if (n[0] > 0) {
				long[] sorted = Arrays.copyOf(samples, n[0]);
				Arrays.sort(sorted);
				double median = sorted[n[0] / 2] / 1.0e6;
				double p95 = sorted[n[0] * 95 / 100] / 1.0e6;
				Criticality.LOGGER.info("Budget test: {} ticks, server tick median {} ms, 95th percentile {} ms, worst {} ms",
						n[0], median, p95, sorted[n[0] - 1] / 1.0e6);
				site.check(median < budget + 20.0, "median tick of " + median + " ms");
				helper.succeed();
			}
		});
	}

	private static void waitUntil(GameTestHelper helper, int patience, BooleanSupplier condition, Runnable then) {
		helper.runAfterDelay(1, () -> {
			if (condition.getAsBoolean()) {
				then.run();
			} else if (patience > 0) {
				waitUntil(helper, patience - 1, condition, then);
			} else {
				helper.fail("Timed out");
			}
		});
	}
}
