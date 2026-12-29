package dev.terraphonic;

import com.mojang.blaze3d.platform.InputConstants;
import dev.terraphonic.ambience.Soundscape;
import dev.terraphonic.ambience.Species;
import dev.terraphonic.client.AcousticsOverlay;
import dev.terraphonic.client.TerraphonicConfigScreen;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.interaction.SoundRewriter;
import dev.terraphonic.openal.AcousticEngine;
import dev.terraphonic.sound.Mixer;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientChunkEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientEntityEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.event.lifecycle.v1.CommonLifecycleEvents;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimplePreparableReloadListener;
import net.minecraft.util.profiling.ProfilerFiller;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;

/** Entry point: owns the parts and wires them to the game. */
public final class Terraphonic implements ClientModInitializer {
	public static final String ID = "terraphonic";
	public static final Logger LOGGER = LoggerFactory.getLogger("Terraphonic");

	private static final TerraphonicConfig CONFIG = TerraphonicConfig.load();
	private static final AcousticEngine ENGINE = new AcousticEngine();
	private static final Mixer MIXER = new Mixer();
	private static final Soundscape SOUNDSCAPE = new Soundscape(MIXER, ENGINE);
	private static final SoundRewriter REWRITER = new SoundRewriter(MIXER, SOUNDSCAPE);
	private static double tickMillis;

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	public static TerraphonicConfig config() {
		return CONFIG;
	}

	public static AcousticEngine engine() {
		return ENGINE;
	}

	public static Mixer mixer() {
		return MIXER;
	}

	public static Soundscape soundscape() {
		return SOUNDSCAPE;
	}

	public static SoundRewriter rewriter() {
		return REWRITER;
	}

	@Override
	public void onInitializeClient() {
		makeRoomForOthers();

		ClientTickEvents.END_CLIENT_TICK.register(Terraphonic::tick);
		ClientChunkEvents.CHUNK_LOAD.register((level, chunk) -> ENGINE.chunkChanged(chunk.getPos().x, chunk.getPos().z));
		ClientChunkEvents.CHUNK_UNLOAD.register((level, chunk) -> ENGINE.chunkChanged(chunk.getPos().x, chunk.getPos().z));
		CommonLifecycleEvents.TAGS_LOADED.register((registries, client) -> {
			if (client) {
				ENGINE.tagsChanged();
			}
		});
		ClientEntityEvents.ENTITY_UNLOAD.register((entity, level) -> {
			if (CONFIG.enabled && level == Minecraft.getInstance().level && entity.getRemovalReason() == Entity.RemovalReason.DISCARDED) {
				REWRITER.vanished(entity);
			}
		});
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(id("wildlife"), new SimplePreparableReloadListener<List<Species>>() {
			@Override
			protected List<Species> prepare(ResourceManager resources, ProfilerFiller profiler) {
				return Species.load(resources);
			}

			@Override
			protected void apply(List<Species> species, ResourceManager resources, ProfilerFiller profiler) {
				SOUNDSCAPE.wildlife().setSpecies(species);
			}
		});

		KeyMapping.Category category = KeyMapping.Category.register(id("keys"));
		KeyMapping settings = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.terraphonic.settings", InputConstants.UNKNOWN.getValue(), category));
		KeyMapping toggle = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.terraphonic.toggle", InputConstants.UNKNOWN.getValue(), category));
		KeyMapping overlay = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.terraphonic.overlay", InputConstants.UNKNOWN.getValue(), category));
		ClientTickEvents.END_CLIENT_TICK.register(client -> {
			while (settings.consumeClick()) {
				client.setScreen(new TerraphonicConfigScreen(client.screen, client.options));
			}
			while (toggle.consumeClick()) {
				CONFIG.enabled = !CONFIG.enabled;
				CONFIG.save();
				if (client.player != null) {
					client.player.displayClientMessage(Component.translatable(CONFIG.enabled ? "terraphonic.message.on" : "terraphonic.message.off"), true);
				}
			}
			while (overlay.consumeClick()) {
				CONFIG.debugOverlay = !CONFIG.debugOverlay;
				CONFIG.save();
			}
		});
		HudElementRegistry.addLast(id("overlay"), new AcousticsOverlay());
	}

	/** Two mods filtering the same source, or two sets of footsteps, sound worse than either alone. */
	private static void makeRoomForOthers() {
		FabricLoader loader = FabricLoader.getInstance();
		if (loader.isModLoaded("sound_physics_remastered")) {
			CONFIG.blockPhysics();
			LOGGER.info("Sound Physics Remastered is installed: leaving occlusion and reverb to it");
		}
		if (loader.isModLoaded("presencefootsteps")) {
			REWRITER.leaveStepsAlone();
			LOGGER.info("Presence Footsteps is installed: leaving footsteps to it");
		}
		if (loader.isModLoaded("ambientsounds")) {
			LOGGER.warn("AmbientSounds is installed as well: two ambience mods will play over each other, consider removing one");
		}
	}

	/** Smoothed cost of one client tick. */
	public static double tickMillis() {
		return tickMillis;
	}

	private static void tick(Minecraft client) {
		if (client.isPaused()) {
			return; // the game has paused every channel; keep the world exactly as it was
		}
		long start = System.nanoTime();
		ENGINE.tick(client);
		Vec3 ear = ENGINE.ear();
		MIXER.tick(ear);
		if (client.level != null && client.player != null && CONFIG.enabled) {
			REWRITER.tick(client.player, client.level);
		}
		SOUNDSCAPE.tick(client, CONFIG, ear);
		tickMillis += ((System.nanoTime() - start) / 1e6 - tickMillis) * 0.05;
	}

	/** The sound engine has (re)started; everything that was playing is gone. */
	public static void soundDeviceOpened(long device) {
		ENGINE.deviceOpened(device);
		SOUNDSCAPE.reset();
		REWRITER.reset();
	}
}
