package net.alicemod.test;

import java.util.Locale;
import java.util.function.Consumer;
import net.alicemod.AliceConfig;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.alicemod.entity.AliceEntity;
import net.alicemod.registry.ModEntities;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.CloudStatus;
import net.minecraft.world.entity.EntitySpawnReason;

/**
 * Photographs Alice from many angles and in every expression. Not an assertion-heavy test: its
 * pictures are how the model, face and gestures get reviewed. Choose what to shoot with
 * {@code -Dalice.studio=model,faces,gestures}.
 */
public class StudioTest implements FabricClientGameTest {
	private static final double X = 0.5;
	private static final double Z = 0.5;

	private ClientGameTestContext context;
	private TestSingleplayerContext world;
	private int ground;

	@Override
	public void runTest(ClientGameTestContext context) {
		String request = System.getProperty("alice.studio", "");
		if (request.isEmpty()) {
			return;
		}
		this.context = context;
		// Only the puppet in front of the camera, not the real one.
		AliceConfig.get().joinsByHerself = false;
		// A tiny window keeps software rendering faster than the tick rate, without which the test
		// server never finds time to load chunks. Screenshots are rendered at full size regardless.
		context.getInput().resizeWindow(240, 240);
		context.runOnClient(mc -> {
			mc.options.menuBackgroundBlurriness().set(0);
			mc.options.hideGui = true;
			mc.options.cloudStatus().set(CloudStatus.OFF);
			mc.options.bobView().set(false);
			mc.options.renderDistance().set(3);
			mc.options.fovEffectScale().set(0.0);
		});
		try (TestSingleplayerContext world = context.worldBuilder().create()) {
			this.world = world;
			world.getServer().runCommand("time set 1800");
			world.getServer().runCommand("gamerule advance_time false");
			world.getServer().runCommand("gamerule spawn_mobs false");
			world.getServer().runCommand("gamemode spectator @a");
			world.getClientWorld().waitForChunksRender();
			this.ground = world.getServer().computeOnServer(s -> s.getPlayerList().getPlayers().getFirst().blockPosition().getY());
			world.getServer().runOnServer(s -> {
				AliceEntity alice = ModEntities.ALICE.create(s.overworld(), EntitySpawnReason.COMMAND);
				alice.setNoAi(true);
				alice.snapTo(X, this.ground, Z, 0.0f, 0.0f);
				alice.setYHeadRot(0.0f);
				alice.setYBodyRot(0.0f);
				s.overworld().addFreshEntity(alice);
			});
			for (String part : request.toLowerCase(Locale.ROOT).split(",")) {
				switch (part.trim()) {
					case "model" -> this.model();
					case "faces" -> this.faces();
					case "gestures" -> this.gestures();
					case "sit" -> this.sit();
					default -> throw new IllegalArgumentException("Unknown studio scene " + part);
				}
			}
		}
	}

	private void model() {
		this.camera(0, 1.0, 3.4, 40);
		this.shoot("model_front");
		this.camera(35, 1.1, 3.4, 40);
		this.shoot("model_three_quarter");
		this.camera(90, 1.0, 3.4, 40);
		this.shoot("model_left");
		this.camera(180, 1.0, 3.4, 40);
		this.shoot("model_back");
		this.camera(-40, 1.0, 3.4, 40);
		this.shoot("model_right_quarter");
		this.camera(-28, 1.62, 1.35, 40);
		this.shoot("model_portrait");
	}

	private void faces() {
		this.camera(10, 1.55, 1.3, 38);
		for (Emotion emotion : Emotion.values()) {
			this.alice(a -> a.setEmotion(emotion, 1.0f));
			this.context.waitTicks(24);
			this.shoot("face_" + emotion.id());
		}
	}

	private void gestures() {
		this.camera(14, 1.05, 3.1, 40);
		for (Gesture gesture : Gesture.values()) {
			if (gesture == Gesture.NONE) {
				continue;
			}
			this.alice(a -> a.playGesture(gesture));
			this.context.waitTicks(17);
			this.shoot("gesture_" + gesture.id());
			this.context.waitTicks(40);
		}
	}

	private void sit() {
		this.camera(35, 0.6, 3.0, 40);
		this.alice(a -> a.setPosture(Posture.SITTING));
		this.context.waitTicks(40);
		this.shoot("sit");
		this.alice(a -> a.setPosture(Posture.DOZING));
		this.context.waitTicks(70);
		this.shoot("doze");
		this.alice(a -> a.setPosture(Posture.STANDING));
	}

	private void alice(Consumer<AliceEntity> action) {
		this.world.getServer().runOnServer(s -> s.overworld().getEntities(ModEntities.ALICE, e -> true).forEach(action));
	}

	/** Orbits the camera; angle 0 faces her, positive moves towards her left. */
	private void camera(double angle, double height, double distance, int fov) {
		double rad = Math.toRadians(angle);
		double x = X + Math.sin(rad) * distance;
		double z = Z + Math.cos(rad) * distance;
		double y = this.ground + height;
		float yaw = (float) Math.toDegrees(Math.atan2(Z - z, X - x)) - 90.0f;
		this.world.getServer().runOnServer(s -> {
			var player = s.getPlayerList().getPlayers().getFirst();
			player.connection.teleport(x, y - player.getEyeHeight(), z, yaw, 0.0f);
		});
		this.context.runOnClient(mc -> mc.options.fov().set(fov));
		this.context.waitTicks(12);
	}

	private void shoot(String name) {
		this.context.takeScreenshot(TestScreenshotOptions.of(name).disableCounterPrefix().withSize(720, 720));
	}
}
