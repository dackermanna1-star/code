package net.alicemod.world;

import java.util.Map;
import java.util.UUID;
import java.util.WeakHashMap;
import net.alicemod.AliceConfig;
import net.alicemod.AliceMod;
import net.alicemod.brain.AliceBrain;
import net.alicemod.character.Gesture;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.registry.ModEntities;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Makes sure there is exactly one Alice and that she is where she should be: beside the first
 * player when a world begins, along on the trip through a portal, and back with her companion after
 * they respawn or log in.
 */
public final class AliceManager {
	private static final Map<MinecraftServer, AliceManager> INSTANCES = new WeakHashMap<>();
	/** Seconds to wait before concluding that she is not simply about to load. */
	private static final int PATIENCE = 4;

	private final MinecraftServer server;
	private @Nullable AliceEntity alice;
	private int missing;
	private int apart;
	private @Nullable String arrivalReaction;

	private AliceManager(MinecraftServer server) {
		this.server = server;
	}

	public static AliceManager of(MinecraftServer server) {
		return INSTANCES.computeIfAbsent(server, AliceManager::new);
	}

	public static void forget(MinecraftServer server) {
		INSTANCES.remove(server);
	}

	private AliceSavedData data() {
		return AliceSavedData.get(this.server);
	}

	/** Her present body, or null while it is not loaded. */
	public @Nullable AliceEntity alice() {
		return this.alice != null && !this.alice.isRemoved() ? this.alice : null;
	}

	public @Nullable AliceBrain brain() {
		AliceEntity body = this.alice();
		return body == null ? null : body.brain();
	}

	/** Called for every Alice that enters a level, whether new or loaded from disk. */
	public void onLoad(AliceEntity body) {
		if (body.isNoAi()) {
			return;
		}
		AliceSavedData data = this.data();
		if (body.generation() == 0 && this.alice() == null) {
			// Summoned by a command: she takes over from whatever body there was before.
			body.setGeneration(data.nextGeneration());
		}
		if (body.generation() != data.generation()) {
			body.discard();
			return;
		}
		this.alice = body;
		this.missing = 0;
	}

	public void onJoin(ServerPlayer player) {
		AliceSavedData data = this.data();
		if (data.companion() == null && AliceConfig.get().joinsByHerself) {
			data.setCompanion(player.getUUID());
		}
		if (player.getUUID().equals(data.companion())) {
			this.missing = 0;
			this.arrivalReaction = data.player(player.getUUID()).introduced() ? "reunion" : null;
		}
	}

	/** Runs once a second. */
	public void everySecond() {
		AliceSavedData data = this.data();
		UUID id = data.companion();
		ServerPlayer companion = id == null ? null : this.server.getPlayerList().getPlayer(id);
		if (companion == null || !companion.isAlive() || companion.isSpectator()) {
			return;
		}
		AliceEntity body = this.alice();
		if (body == null) {
			boolean waitsElsewhere = data.mode() == CompanionMode.STAY && data.position() != null && !this.shouldBeLoaded(data.position());
			if (!waitsElsewhere && ++this.missing >= PATIENCE) {
				this.arrive(companion);
			}
			return;
		}
		this.missing = 0;
		if (data.mode() == CompanionMode.STAY) {
			return;
		}
		boolean elsewhere = body.level() != companion.level();
		if (elsewhere || body.distanceToSqr(companion) > 64.0 * 64.0) {
			if (++this.apart >= (elsewhere ? 2 : 4)) {
				this.apart = 0;
				this.bringAlong(body, companion);
			}
		} else {
			this.apart = 0;
			if (this.arrivalReaction != null && body.distanceToSqr(companion) < 144.0 && body.brain() != null) {
				body.brain().reactions().react(this.arrivalReaction, Map.of(), companion);
				this.arrivalReaction = null;
			}
		}
	}

	private boolean shouldBeLoaded(GlobalPos pos) {
		ServerLevel level = this.server.getLevel(pos.dimension());
		return level != null && level.isPositionEntityTicking(pos.pos());
	}

	/** Has her say something specific once she is back with her companion. */
	public void announceArrival(String reaction) {
		this.arrivalReaction = reaction;
	}

	/** The last resort when she cannot walk: she turns up next to the player, out of view if possible. */
	public void bringAlong(AliceEntity body, ServerPlayer player) {
		if (body.level() != player.level()) {
			body.discard();
			this.alice = null;
			this.arrive(player);
			return;
		}
		Vec3 spot = findSpot(player, false);
		if (spot != null) {
			body.stopRiding();
			body.standUp();
			body.teleportTo(spot.x, spot.y, spot.z);
			body.getNavigation().stop();
			AliceMod.LOGGER.debug("Alice had no way to walk to {} and was moved", player.getPlainTextName());
		}
	}

	/** Gives her a new body next to the player. */
	public @Nullable AliceEntity arrive(ServerPlayer player) {
		AliceSavedData data = this.data();
		PlayerMemory memory = data.player(player.getUUID());
		boolean firstTime = !memory.introduced() && memory.fact("met") == null;
		Vec3 spot = findSpot(player, firstTime);
		if (spot == null) {
			return null;
		}
		ServerLevel level = player.level();
		AliceEntity body = ModEntities.ALICE.create(level, EntitySpawnReason.EVENT);
		if (body == null) {
			return null;
		}
		float yaw = (float) (Mth.atan2(player.getZ() - spot.z, player.getX() - spot.x) * Mth.RAD_TO_DEG) - 90.0f;
		body.snapTo(spot.x, spot.y, spot.z, yaw, 0.0f);
		body.setYHeadRot(yaw);
		body.setYBodyRot(yaw);
		body.setGeneration(data.nextGeneration());
		if (data.mode() != CompanionMode.FOLLOW) {
			data.setMode(CompanionMode.FOLLOW);
		}
		this.missing = 0;
		level.addFreshEntity(body);
		AliceBrain brain = body.brain();
		if (firstTime && brain != null) {
			body.playGesture(Gesture.WAVE);
			brain.gaze().attend(player, 200, 1);
			brain.reactions().react("first_sight", Map.of(), player);
			memory.setFact("met", "yes");
		}
		return body;
	}

	/** The talk key, or a call from somewhere else in the world. */
	public void requestTalk(ServerPlayer player) {
		AliceEntity body = this.alice();
		boolean mine = player.getUUID().equals(this.data().companion());
		if (body == null || body.level() != player.level() || body.distanceToSqr(player) > 48.0 * 48.0) {
			if (mine && !player.isSpectator()) {
				// Calling her ends the waiting.
				this.data().setMode(CompanionMode.FOLLOW);
				if (body != null) {
					this.bringAlong(body, player);
				} else {
					this.arrive(player);
				}
			}
			return;
		}
		AliceBrain brain = body.brain();
		if (brain == null) {
			return;
		}
		if (body.distanceToSqr(player) <= 36.0) {
			brain.startConversation(player);
		} else if (mine) {
			this.data().setMode(CompanionMode.FOLLOW);
			body.comeTo(player);
			brain.reactions().react("called", Map.of(), player);
		}
	}

	// --- finding a place to stand -----------------------------------------------------------

	/**
	 * A safe spot a few blocks from the player. {@code visible} asks for one in their field of view,
	 * used only the very first time; otherwise she avoids appearing before their eyes.
	 */
	public static @Nullable Vec3 findSpot(ServerPlayer player, boolean visible) {
		ServerLevel level = player.level();
		Vec3 best = null;
		double bestScore = Double.NEGATIVE_INFINITY;
		Vec3 view = player.getLookAngle().multiply(1.0, 0.0, 1.0).normalize();
		BlockPos center = player.blockPosition();
		for (int attempt = 0; attempt < 90; attempt++) {
			double angle = player.getRandom().nextDouble() * Math.PI * 2.0;
			double reach = attempt < 60 ? 2.0 + player.getRandom().nextDouble() * 2.0 : 3.0 + player.getRandom().nextDouble() * 6.0;
			int x = Mth.floor(player.getX() + Math.cos(angle) * reach);
			int z = Mth.floor(player.getZ() + Math.sin(angle) * reach);
			for (int dy = 3; dy >= -5; dy--) {
				BlockPos pos = new BlockPos(x, center.getY() + dy, z);
				if (!canStandAt(level, pos)) {
					continue;
				}
				Vec3 spot = Vec3.atBottomCenterOf(pos);
				double facing = view.dot(spot.subtract(player.position()).multiply(1.0, 0.0, 1.0).normalize());
				double score = (visible ? 1.0 - Math.abs(facing - 0.72) * 2.0 : -facing) - Math.abs(dy) * 0.35 - Math.abs(spot.distanceTo(player.position()) - 2.6) * 0.25;
				if (score > bestScore) {
					bestScore = score;
					best = spot;
				}
				break;
			}
		}
		if (best == null && canStandAt(level, center)) {
			best = player.position();
		}
		return best;
	}

	private static boolean canStandAt(ServerLevel level, BlockPos pos) {
		if (!level.isLoaded(pos)) {
			return false;
		}
		BlockState ground = level.getBlockState(pos.below());
		if (ground.getCollisionShape(level, pos.below()).isEmpty() || ground.is(BlockTags.CAMPFIRES) || ground.is(net.minecraft.world.level.block.Blocks.MAGMA_BLOCK) || ground.is(net.minecraft.world.level.block.Blocks.CACTUS)) {
			return false;
		}
		if (!level.getFluidState(pos).isEmpty() || !level.getFluidState(pos.above()).isEmpty() || level.getFluidState(pos.below()).is(FluidTags.LAVA) || level.getBlockState(pos).is(BlockTags.FIRE)) {
			return false;
		}
		AABB box = ModEntities.ALICE.getDimensions().makeBoundingBox(Vec3.atBottomCenterOf(pos));
		return level.noCollision((Entity) null, box);
	}
}
