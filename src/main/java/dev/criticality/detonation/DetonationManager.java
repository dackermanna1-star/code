package dev.criticality.detonation;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.criticality.Criticality;
import dev.criticality.config.GameplayConfig;
import dev.criticality.network.DetonationPayload;
import dev.criticality.network.StopPayload;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModRegistries;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.entity.event.v1.ServerEntityWorldChangeEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerPlayerEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Owns the active detonations of one dimension, saves them with the world and keeps clients in sync. */
public final class DetonationManager extends SavedData {
	private static final Codec<DetonationManager> CODEC = RecordCodecBuilder.create(i -> i.group(
			Codec.INT.fieldOf("next_id").forGetter(m -> m.nextId),
			Detonation.CODEC.listOf().fieldOf("active").forGetter(m -> m.active)
	).apply(i, DetonationManager::new));
	private static final SavedDataType<DetonationManager> TYPE = new SavedDataType<>("criticality_detonations", DetonationManager::new, CODEC, null);

	private int nextId;
	private final List<Detonation> active;

	private DetonationManager() {
		this(0, List.of());
	}

	private DetonationManager(int nextId, List<Detonation> active) {
		this.nextId = nextId;
		this.active = new ArrayList<>(active);
	}

	public static DetonationManager of(ServerLevel level) {
		return level.getDataStorage().computeIfAbsent(TYPE);
	}

	public static void init() {
		ServerTickEvents.END_WORLD_TICK.register(level -> of(level).tick(level));
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> of(handler.player.level()).sync(handler.player));
		ServerEntityWorldChangeEvents.AFTER_PLAYER_CHANGE_WORLD.register((player, origin, destination) -> of(destination).sync(player));
		ServerPlayerEvents.AFTER_RESPAWN.register((oldPlayer, newPlayer, alive) -> of(newPlayer.level()).sync(newPlayer));
	}

	public List<Detonation> active() {
		return List.copyOf(active);
	}

	/** Clouds that are merely drifting away do not count against the limit, only ones that still change the world. */
	public boolean isBusy() {
		return active.stream().filter(Detonation::isWorking).count() >= GameplayConfig.get().maxConcurrentDetonations;
	}

	/**
	 * Sets off a device.
	 *
	 * @return the detonation, or null if the profile does not exist or too many are already running
	 */
	public @Nullable Detonation detonate(ServerLevel level, ResourceKey<DetonationProfile> key, Vec3 burst, float scale, @Nullable LivingEntity source) {
		var holder = level.registryAccess().lookupOrThrow(ModRegistries.DEVICE).get(key);
		if (holder.isEmpty()) {
			Criticality.LOGGER.warn("Unknown device profile {}", key.identifier());
			return null;
		}
		if (isBusy()) {
			Criticality.LOGGER.info("Ignored detonation of {}: limit of concurrent detonations reached", key.identifier());
			return null;
		}
		DetonationProfile profile = holder.get().value();
		float fireball = profile.resolve(scale).fireballRadius();
		BurstSite.Survey survey = BurstSite.survey(level, burst, Math.min(fireball * 1.2F, 48.0F));
		RandomSource random = level.random;
		float heading = random.nextFloat() * (float) (Math.PI * 2.0);
		float wind = (0.35F + random.nextFloat() * 0.75F) * (level.isThundering() ? 2.2F : level.isRaining() ? 1.5F : 1.0F);
		// Buried or slightly sunken devices are treated as surface bursts of the ground above them.
		float height = (float) Math.max(burst.y - survey.groundY(), 0.0);
		DetonationInfo info = new DetonationInfo(nextId++, key, scale, new Vec3(burst.x, survey.groundY(), burst.z), height, level.getGameTime(),
				random.nextFloat(), (float) Math.cos(heading) * wind, (float) Math.sin(heading) * wind, GameplayConfig.get().soundSpeed, survey.site());
		Detonation detonation = new Detonation(info);
		active.add(detonation);
		setDirty();
		Criticality.LOGGER.info("{} detonated at {} in {}{}", key.identifier(), info.burstPoint(), level.dimension().identifier(),
				source == null ? "" : " by " + source.getScoreboardName());
		double range = GameplayConfig.get().visibleRange;
		for (ServerPlayer player : level.players()) {
			if (player.position().closerThan(burst, range)) {
				ServerPlayNetworking.send(player, new DetonationPayload(info));
			}
		}
		return detonation;
	}

	/** Ends every detonation, including unfinished world changes. */
	public int stop(ServerLevel level) {
		int count = active.size();
		active.clear();
		setDirty();
		level.players().forEach(p -> ServerPlayNetworking.send(p, StopPayload.INSTANCE));
		return count;
	}

	private void sync(ServerPlayer player) {
		double range = GameplayConfig.get().visibleRange;
		for (Detonation detonation : active) {
			if (player.position().closerThan(detonation.info().groundZero(), range)) {
				ServerPlayNetworking.send(player, new DetonationPayload(detonation.info()));
			}
		}
	}

	private void tick(ServerLevel level) {
		if (active.isEmpty() || !level.tickRateManager().runsNormally()) {
			return;
		}
		// One budget for the whole dimension, so several detonations share it instead of adding up.
		long deadline = System.nanoTime() + (long) (GameplayConfig.get().destructionBudgetMs * 1.0E6F);
		for (int i = 0; i < active.size(); i++) {
			active.get(i).tick(level, deadline);
		}
		active.removeIf(Detonation::isFinished);
		setDirty();
	}
}
