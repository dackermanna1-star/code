package dev.terraphonic.stage;

import dev.terraphonic.Terraphonic;
import dev.terraphonic.client.TerraphonicConfigScreen;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.sound.LoopVoice;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.sounds.SoundSource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;

/**
 * A sound stage inside the real game: builds rooms, walls and floors, makes noise in them and records
 * what comes out of OpenAL. {@code tools/stage/measure.py} turns the recording into numbers.
 *
 * <p>Run with {@code -Dterraphonic.scenes=acoustics,interaction,ambience} to pick parts, and with
 * {@code -Dterraphonic.vanilla=true} to record plain Minecraft as a reference.
 */
public final class SoundStage implements FabricClientGameTest {
	private static final int GROUND = -60;

	private ClientGameTestContext context;
	private TestServerContext server;
	private Recorder recorder;

	@Override
	public void runTest(ClientGameTestContext context) {
		this.context = context;
		recorder = new Recorder(context);
		Set<String> scenes = Set.of(System.getProperty("terraphonic.scenes", "acoustics,interaction,ambience").split(","));

		if (Boolean.getBoolean("terraphonic.vanilla")) {
			context.runOnClient(client -> Terraphonic.config().enabled = false);
		}
		check(Terraphonic.engine().reverbBuses() == 3, "expected three reverb buses, got " + Terraphonic.engine().reverbBuses());
		context.runOnClient(client -> {
			client.options.renderDistance().set(6);
			client.options.getSoundSourceOptionInstance(SoundSource.MUSIC).set(0.0);
		});
		if (scenes.contains("screens")) {
			context.setScreen(() -> new TerraphonicConfigScreen(null, net.minecraft.client.Minecraft.getInstance().options));
			context.waitTicks(3);
			context.takeScreenshot("settings");
			context.setScreen(() -> null);
		}

		if (scenes.contains("settings")) {
			settings(); // on its own: reopening the sound device starts the recording over
		}
		if (scenes.contains("acoustics") || scenes.contains("interaction") || scenes.contains("screens")) {
			try (TestSingleplayerContext world = context.worldBuilder().create()) {
				server = world.getServer();
				world.getClientWorld().waitForChunksRender();
				command("gamemode creative @a", "weather clear", "time set 6000", "gamerule spawn_mobs false");
				context.waitTicks(40);
				if (scenes.contains("screens")) {
					context.runOnClient(client -> Terraphonic.config().debugOverlay = true);
					context.waitTicks(10);
					context.takeScreenshot("overlay");
					context.runOnClient(client -> Terraphonic.config().debugOverlay = false);
				}
				if (scenes.contains("acoustics")) {
					acoustics();
				}
				if (scenes.contains("interaction")) {
					interaction();
				}
			}
			recorder.save("stage.json");
		}
		if (scenes.contains("ambience")) {
			try (TestSingleplayerContext world = context.worldBuilder().setUseConsistentSettings(false).adjustSettings(settings -> {
				settings.setSeed("terraphonic");
				settings.setAllowCommands(true);
			}).create()) {
				server = world.getServer();
				world.getClientWorld().waitForChunksRender();
				command("gamemode creative @a", "gamerule advance_weather false", "gamerule spawn_mobs false");
				new Expedition(context, server, recorder).run();
			}
			recorder.save("stage.json");
		}
	}

	// ---- settings while playing ---------------------------------------------------------------

	private void settings() {
		Path file = FabricLoader.getInstance().getConfigDir().resolve("terraphonic.json");
		context.runOnClient(client -> {
			TerraphonicConfig config = new TerraphonicConfig();
			config.windVolume = 0.37f;
			config.occlusionQuality = TerraphonicConfig.Occlusion.FAST;
			config.save();
			TerraphonicConfig back = TerraphonicConfig.load();
			check(back.windVolume == 0.37f && back.occlusionQuality == TerraphonicConfig.Occlusion.FAST, "settings survive saving and loading");
			write(file, "{\"windVolume\": 99, \"environmentalDetail\": \"NO_SUCH\", \"unknown\": 1}");
			back = TerraphonicConfig.load();
			check(back.windVolume == 1.5f && back.environmentalDetail == TerraphonicConfig.Detail.HIGH, "wrong values are repaired");
			write(file, "{ this is not json");
			check(TerraphonicConfig.load().windVolume == 1, "a broken file means defaults");
			new TerraphonicConfig().save();
		});
		try (TestSingleplayerContext world = context.worldBuilder().create()) {
			server = world.getServer();
			world.getClientWorld().waitForChunksRender();
			command("gamemode creative @a", "weather rain", "time set 6000");
			context.waitTicks(200);
			check(playing() > 0, "rain and wind are playing");
			context.runOnClient(client -> Terraphonic.config().enabled = false);
			context.waitTicks(120);
			check(playing() == 0, "nothing of ours plays while switched off, found " + playing());
			context.runOnClient(client -> Terraphonic.config().enabled = true);
			context.waitTicks(200);
			check(playing() > 0, "everything comes back");
			for (TerraphonicConfig.Reverb quality : new TerraphonicConfig.Reverb[] {TerraphonicConfig.Reverb.OFF, TerraphonicConfig.Reverb.LOW, TerraphonicConfig.Reverb.MEDIUM, TerraphonicConfig.Reverb.HIGH}) {
				context.runOnClient(client -> {
					Terraphonic.config().reverbQuality = quality;
					client.getSoundManager().reload();
				});
				context.waitTicks(100);
				check(Terraphonic.engine().reverbBuses() == quality.buses, quality + " gives " + Terraphonic.engine().reverbBuses() + " buses");
				check(playing() > 0, "the soundscape restarts after the device was reopened with " + quality);
			}
			Terraphonic.LOGGER.info("[stage] settings: all checks passed");
		}
	}

	private static void write(Path file, String text) {
		try {
			Files.writeString(file, text);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** How many of the mod's own sounds the game is playing. */
	private int playing() {
		return context.computeOnClient(client -> Terraphonic.mixer().activeLoops() + Terraphonic.mixer().activeShots());
	}

	// ---- controlled measurements ------------------------------------------------------------

	private void acoustics() {
		solo(true);
		stand(0.5, GROUND, 0.5, 0);
		recorder.record("silence", 40);

		LoopVoice source = start(SoundFamily.WATER_WATERFALL, 0.5, GROUND + 1.5, 10.5);
		recorder.record("open 10 ahead", 60);
		move(source, -9.5, GROUND + 1.5, 0.5);
		recorder.record("open 10 right", 60);
		move(source, 0.5, GROUND + 1.5, 30.5);
		recorder.record("open 30 ahead", 60);
		move(source, 0.5, GROUND + 1.5, 10.5);

		command("fill -20 -60 5 20 -48 5 stone");
		recorder.record("one stone wall", 60);
		command("fill -20 -60 5 20 -48 7 stone");
		recorder.record("three stone walls", 60);
		command("fill -20 -60 5 20 -48 7 air", "fill -20 -60 5 20 -48 5 oak_planks");
		recorder.record("one plank wall", 60);
		command("fill -20 -60 5 20 -48 5 stone", "fill -6 -60 5 -5 -58 5 air");
		recorder.record("stone wall, opening to the right", 80);
		command("fill -20 -60 5 20 -48 5 air", "fill -4 -60 4 4 -55 7 oak_leaves[persistent=true]");
		recorder.record("four leaves", 60);
		command("fill -4 -60 4 4 -55 7 air");
		stop(source);

		impulses("impulse outdoors");
		hollow(-13, -61, -13, 13, -46, 13, "stone");
		impulses("impulse stone hall");
		hollow(-13, -61, -13, 13, -46, 13, "air");
		hollow(-3, -61, -3, 3, -56, 3, "oak_planks");
		impulses("impulse wooden room");
		hollow(-3, -61, -3, 3, -56, 3, "white_wool");
		impulses("impulse wool room");
		hollow(-3, -61, -3, 3, -56, 3, "air");
		hollow(-2, -61, -40, 2, -57, 40, "stone");
		impulses("impulse tunnel");
		hollow(-2, -61, -40, 2, -57, 40, "air");
		command("fill -14 -61 -14 14 -61 14 grass_block");

		LoopVoice wet = start(SoundFamily.WATER_WATERFALL, 0.5, GROUND + 1.5, 8.5);
		command("fill -6 -60 -6 6 -56 6 water");
		stand(0.5, GROUND, 0.5, 0);
		recorder.record("under water", 60);
		command("fill -6 -60 -6 6 -56 6 air");
		stop(wet);
		solo(false);
	}

	private void impulses(String name) {
		stand(0.5, GROUND, 0.5, 0);
		context.waitTicks(50); // let the probe see the new room and the smoothing settle
		context.runOnClient(client -> Terraphonic.config().blockVolume = 1);
		recorder.record(name, 150, () -> {
			for (int i = 0; i < 3; i++) {
				context.runOnClient(client -> Terraphonic.mixer().shot(SoundFamily.DIG_STONE, SoundSource.BLOCKS, 0.5, GROUND + 1, 2.0, 1, 1, 0, Mixer.Priority.IMPORTANT));
				context.waitTicks(50);
			}
		});
		context.runOnClient(client -> Terraphonic.config().blockVolume = 0); // clearing the set would sound like a collapse
	}

	// ---- movement and blocks ----------------------------------------------------------------

	private void interaction() {
		context.runOnClient(client -> client.options.getSoundSourceOptionInstance(SoundSource.WEATHER).set(0.0));
		String[] floors = {"grass_block", "dirt", "stone", "oak_planks", "gravel", "sand", "snow_block", "mud", "iron_block", "white_wool"};
		for (String floor : floors) {
			command("fill -2 -61 0 2 -61 40 " + floor);
			walk("walk " + floor);
		}
		command("fill -2 -61 0 2 -61 40 grass_block", "fill -2 -60 0 2 -60 40 water");
		walk("walk shallow water");
		command("fill -2 -60 0 2 -60 40 leaf_litter[segment_amount=4]");
		walk("walk leaf litter");
		command("fill -2 -60 0 2 -60 40 short_grass");
		walk("walk tall grass");
		command("fill -2 -60 0 2 -60 40 air", "item replace entity @a armor.chest with chainmail_chestplate", "item replace entity @a armor.legs with iron_leggings");
		walk("walk in armour");
		command("item replace entity @a armor.chest with air", "item replace entity @a armor.legs with air");

		command("gamemode survival @a", "effect give @a mining_fatigue infinite 0 true", "item replace entity @a weapon.mainhand with iron_pickaxe");
		dig("dig stone", "stone");
		command("item replace entity @a weapon.mainhand with iron_axe");
		dig("dig log", "oak_log");
		command("item replace entity @a weapon.mainhand with wooden_shovel");
		dig("dig dirt", "dirt");
		command("effect clear @a", "gamemode creative @a", "fill -2 -61 0 2 -61 40 grass_block");
		stand(0.5, GROUND, 0.5, 0);
		context.waitTicks(20);

		command("fill 8 -60 8 13 -55 13 stone");
		context.waitTicks(20);
		recorder.record("collapse stone", 100, () -> command("fill 8 -60 8 13 -55 13 air"));
		command("fill 8 -60 8 11 -57 11 oak_log");
		context.waitTicks(20);
		recorder.record("collapse wood", 100, () -> command("fill 8 -60 8 11 -57 11 air"));
		recorder.record("explosion near", 120, () -> command("summon tnt 0.5 -60 12.5 {fuse:1}"));
		context.waitTicks(100);
		recorder.record("explosion 45", 160, () -> command("summon tnt 0.5 -60 45.5 {fuse:10}"));
		recorder.record("explosion 75", 160, () -> command("summon tnt 0.5 -60 75.5 {fuse:10}"));
		context.runOnClient(client -> client.options.getSoundSourceOptionInstance(SoundSource.WEATHER).set(1.0));
		recorder.record("lightning 25", 200, () -> command("summon lightning_bolt 0 -60 25"));
		recorder.record("lightning 90", 240, () -> command("summon lightning_bolt 0 -60 90"));
	}

	private void walk(String name) {
		stand(0.5, GROUND, 1.5, 0);
		context.waitTicks(10);
		recorder.record(name, 60, () -> context.getInput().holdKeyFor(options -> options.keyUp, 60));
	}

	private void dig(String name, String block) {
		command("fill -1 -60 3 1 -58 5 " + block);
		stand(0.5, GROUND, 1.2, 0);
		context.waitTicks(10);
		recorder.record(name, 20, () -> context.getInput().holdKeyFor(options -> options.keyAttack, 100));
		command("fill -1 -60 3 1 -58 5 air");
	}

	// ---- helpers ----------------------------------------------------------------------------

	/** Mutes everything but the test sources. */
	private void solo(boolean on) {
		context.runOnClient(client -> {
			TerraphonicConfig c = Terraphonic.config();
			float v = on ? 0 : 1;
			c.windVolume = c.rainVolume = c.thunderVolume = c.fireVolume = c.wildlifeVolume = c.insectVolume = c.caveVolume = c.structureVolume = c.footstepVolume = c.gearVolume = c.blockVolume = v;
		});
	}

	private LoopVoice start(SoundFamily family, double x, double y, double z) {
		return context.computeOnClient(client -> {
			LoopVoice voice = Terraphonic.mixer().loop(family, x, y, z);
			voice.gain(1);
			return voice;
		});
	}

	private void move(LoopVoice voice, double x, double y, double z) {
		context.runOnClient(client -> voice.at(x, y, z));
		context.waitTicks(30);
	}

	private void stop(LoopVoice voice) {
		context.runOnClient(client -> voice.release());
		context.waitTicks(40);
	}

	private void stand(double x, double y, double z, float yaw) {
		command("tp @a " + x + " " + y + " " + z + " " + yaw + " 0");
		context.waitTicks(3);
	}

	private void hollow(int x0, int y0, int z0, int x1, int y1, int z1, String block) {
		command("fill " + x0 + " " + y0 + " " + z0 + " " + x1 + " " + y1 + " " + z1 + " " + block + (block.equals("air") ? "" : " hollow"));
	}

	private void command(String... commands) {
		for (String c : commands) {
			server.runCommand(c);
		}
		context.waitTicks(6);
	}

	private static void check(boolean ok, String message) {
		if (!ok) {
			throw new AssertionError(message);
		}
	}
}
