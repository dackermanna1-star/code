package dev.criticality.test;

import com.mojang.blaze3d.platform.NativeImage;
import dev.criticality.Criticality;
import dev.criticality.client.CriticalityClient;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;
import dev.criticality.client.gui.ConfigScreen;
import dev.criticality.detonation.BurstSite;
import dev.criticality.detonation.DetonationInfo;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModRegistries;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Properties;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.phys.Vec3;

/** End to end tests with a real client: rendering on the GPU, the settings screen, and a dedicated server. */
public final class ClientTests implements FabricClientGameTest {
	private static final List<ResourceKey<DetonationProfile>> DEVICES = List.of(ModRegistries.DAVY_CROCKETT, ModRegistries.LITTLE_BOY,
			ModRegistries.FAT_MAN, ModRegistries.TRINITY, ModRegistries.CASTLE_BRAVO, ModRegistries.TSAR_BOMBA);

	@Override
	public void runTest(ClientGameTestContext context) {
		if (System.getProperty("criticality.studio") != null) {
			return;
		}
		context.runOnClient(mc -> {
			ClientConfig config = ClientConfig.get();
			config.quality = QualityPreset.Level.LOW;
			config.adaptiveQuality = false;
			config.cameraShake = 0.0F;
			mc.options.hideGui = true;
		});
		rendering(context);
		multiplayer(context);
	}

	private static void rendering(ClientGameTestContext context) {
		try (var world = context.worldBuilder().create()) {
			world.getServer().runCommand("time set 6000");
			world.getServer().runCommand("gamerule minecraft:advance_time false");
			world.getServer().runCommand("gamemode spectator @a");
			world.getServer().runCommand("tp @a 0 -20 0 0 -5");
			world.getClientWorld().waitForChunksRender();
			context.waitTicks(10);
			float empty = difference(context, "empty", "empty_again");
			check(empty < 0.002F, "the empty scene is not stable: " + empty);
			for (ResourceKey<DetonationProfile> device : DEVICES) {
				String name = device.identifier().getPath();
				for (float age : new float[]{1.0F, 25.0F}) {
					float changed = stage(context, device, age, name + "_" + (int) age);
					check(changed > 0.004F, name + " is invisible after " + age + " s, only " + changed + " of the picture changed");
				}
			}
			context.runOnClient(mc -> ClientConfig.get().mushroomClouds = false);
			float flash = stage(context, ModRegistries.FAT_MAN, 1.0F, "toggle_flash");
			float cloud = stage(context, ModRegistries.FAT_MAN, 25.0F, "toggle_cloud");
			context.runOnClient(mc -> ClientConfig.get().mushroomClouds = true);
			check(flash > 0.004F, "the flash must stay visible without mushroom clouds");
			check(cloud < 0.004F, "a mushroom cloud was drawn although it is disabled: " + cloud);

			context.setScreen(() -> new ConfigScreen(null));
			context.waitTicks(3);
			context.setScreen(() -> null);
		}
	}

	/** Packets, arrival of block changes, and joining while a detonation is already running. */
	private static void multiplayer(ClientGameTestContext context) {
		Properties properties = new Properties();
		properties.setProperty("level-type", "flat");
		properties.setProperty("spawn-protection", "0");
		try (var server = context.worldBuilder().createServer(properties)) {
			long start;
			int id;
			try (var connection = server.connect()) {
				connection.getClientWorld().waitForChunksDownload();
				server.runCommand("gamemode spectator @a");
				server.runCommand("tp @a 0 -30 -60 0 20");
				context.waitTicks(20);
				server.runCommand("criticality detonate criticality:little_boy 0 -58 0 0.3");
				context.waitFor(mc -> CriticalityClient.detonations().active().size() == 1, 100);
				id = context.computeOnClient(mc -> CriticalityClient.detonations().active().getFirst().info.id());
				start = context.computeOnClient(mc -> CriticalityClient.detonations().active().getFirst().info.startTick());
				// The crater has to arrive at the client as well.
				context.waitFor(mc -> mc.level.getBlockState(net.minecraft.core.BlockPos.containing(0.0, -61.0, 0.0)).isAir(), 200);
			}
			check(context.computeOnClient(mc -> CriticalityClient.detonations().active().isEmpty() || mc.level == null), "detonations survived the disconnect");
			try (var connection = server.connect()) {
				connection.getClientWorld().waitForChunksDownload();
				context.waitFor(mc -> CriticalityClient.detonations().active().size() == 1, 100);
				DetonationInfo info = context.computeOnClient(mc -> CriticalityClient.detonations().active().getFirst().info);
				check(info.id() == id && info.startTick() == start, "a late join must continue the running detonation, got " + info);
				server.runCommand("criticality stop");
				context.waitFor(mc -> CriticalityClient.detonations().active().isEmpty(), 100);
			}
		}
	}

	/** Shows one detonation and returns the share of the picture that differs from the empty scene. */
	private static float stage(ClientGameTestContext context, ResourceKey<DetonationProfile> device, float age, String name) {
		context.runOnClient(mc -> {
			DetonationProfile profile = mc.level.registryAccess().lookupOrThrow(ModRegistries.DEVICE).getValueOrThrow(device);
			var size = profile.resolve(1.0F);
			Vec3 at = new Vec3(0.0, -60.0, size.cloudHeight() * 1.6);
			CriticalityClient.detonations().add(new DetonationInfo(mc.level.random.nextInt(), device, 1.0F, at, size.burstHeight(),
					mc.level.getGameTime() - Math.round(age * 20.0F), 0.4F, 0.5F, 0.2F, 120.0F, new BurstSite(1.0F, 0x976D4D, 0.0F, 0.4F)));
		});
		context.waitTicks(2);
		float changed = difference(context, "empty", name);
		context.runOnClient(mc -> CriticalityClient.detonations().clear());
		context.waitTicks(2);
		check(!context.computeOnClient(mc -> CriticalityClient.renderer().isFailed()), "the shaders do not compile on this driver");
		return changed;
	}

	private static Path empty;

	private static float difference(ClientGameTestContext context, String reference, String name) {
		if (empty == null) {
			empty = context.takeScreenshot(reference);
		}
		Path shot = context.takeScreenshot(name);
		try (InputStream a = Files.newInputStream(empty); InputStream b = Files.newInputStream(shot);
				NativeImage before = NativeImage.read(a); NativeImage after = NativeImage.read(b)) {
			int changed = 0;
			for (int y = 0; y < before.getHeight(); y++) {
				for (int x = 0; x < before.getWidth(); x++) {
					int p = before.getPixel(x, y);
					int q = after.getPixel(x, y);
					int d = Math.abs((p >> 16 & 255) - (q >> 16 & 255)) + Math.abs((p >> 8 & 255) - (q >> 8 & 255)) + Math.abs((p & 255) - (q & 255));
					changed += d > 24 ? 1 : 0;
				}
			}
			float share = changed / (float) (before.getWidth() * before.getHeight());
			Criticality.LOGGER.info("Client test: {} changes {}% of the picture", name, Math.round(share * 1000.0F) / 10.0F);
			return share;
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static void check(boolean condition, String message) {
		if (!condition) {
			throw new AssertionError(message);
		}
	}
}
