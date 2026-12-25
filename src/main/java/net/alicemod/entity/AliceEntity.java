package net.alicemod.entity;

import java.util.Optional;
import net.alicemod.brain.AliceBrain;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.alicemod.entity.ai.ConversationGoal;
import net.alicemod.entity.ai.ExploreGoal;
import net.alicemod.entity.ai.FollowGoal;
import net.alicemod.entity.ai.GuideGoal;
import net.alicemod.entity.ai.KeepSafeGoal;
import net.alicemod.entity.ai.RestGoal;
import net.alicemod.entity.ai.WanderGoal;
import net.alicemod.world.AliceSavedData;
import net.alicemod.world.GiftTaste;
import net.minecraft.core.BlockPos;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageTypes;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.OpenDoorGoal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.pathfinder.PathType;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Alice's body. It moves, is seen and can be touched; what she thinks and says is the business of
 * her {@link AliceBrain}, and what she remembers lives in {@link AliceSavedData}.
 */
public class AliceEntity extends PathfinderMob {
	private static final EntityDataAccessor<Integer> DATA_EMOTION = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Float> DATA_INTENSITY = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.FLOAT);
	private static final EntityDataAccessor<Integer> DATA_GESTURE = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Integer> DATA_POSTURE = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Integer> DATA_GAZE_ENTITY = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Optional<BlockPos>> DATA_GAZE_POS = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.OPTIONAL_BLOCK_POS);

	/** Slot for the client's animation state. The server never touches it. */
	public @Nullable Object clientData;

	private @Nullable AliceBrain brain;
	private int generation;
	private @Nullable BlockPos anchor;
	private int sitUntil;
	private @Nullable ServerPlayer comingTo;
	private int comingUntil;
	private int holdingUntil;
	private int lastStartle = -200;

	public AliceEntity(EntityType<? extends AliceEntity> type, Level level) {
		super(type, level);
		this.setPersistenceRequired();
		this.getNavigation().setCanOpenDoors(true);
		this.getNavigation().setCanFloat(true);
		this.getNavigation().setRequiredPathLength(48.0f);
		this.setPathfindingMalus(PathType.WATER, 3.0f);
		this.setPathfindingMalus(PathType.WATER_BORDER, 1.0f);
		this.setPathfindingMalus(PathType.DANGER_FIRE, 24.0f);
		this.setPathfindingMalus(PathType.DAMAGE_FIRE, -1.0f);
		this.setPathfindingMalus(PathType.DANGER_OTHER, 24.0f);
		this.setPathfindingMalus(PathType.DANGER_POWDER_SNOW, -1.0f);
		this.setPathfindingMalus(PathType.DAMAGE_CAUTIOUS, 12.0f);
	}

	@Override
	protected void registerGoals() {
		this.goalSelector.addGoal(0, new FloatGoal(this));
		this.goalSelector.addGoal(1, new OpenDoorGoal(this, true));
		this.goalSelector.addGoal(2, new KeepSafeGoal(this));
		this.goalSelector.addGoal(3, new ConversationGoal(this));
		this.goalSelector.addGoal(4, new GuideGoal(this));
		this.goalSelector.addGoal(5, new FollowGoal(this));
		this.goalSelector.addGoal(6, new RestGoal(this));
		this.goalSelector.addGoal(7, new ExploreGoal(this));
		this.goalSelector.addGoal(8, new WanderGoal(this));
	}

	public static AttributeSupplier.Builder createAttributes() {
		return PathfinderMob.createMobAttributes()
			.add(Attributes.MAX_HEALTH, 30.0)
			.add(Attributes.MOVEMENT_SPEED, 0.3)
			.add(Attributes.FOLLOW_RANGE, 40.0)
			.add(Attributes.STEP_HEIGHT, 1.0)
			// She grew up by a river.
			.add(Attributes.WATER_MOVEMENT_EFFICIENCY, 0.65);
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
		super.defineSynchedData(builder);
		builder.define(DATA_EMOTION, Emotion.NEUTRAL.ordinal());
		builder.define(DATA_INTENSITY, 1.0f);
		builder.define(DATA_GESTURE, 0);
		builder.define(DATA_POSTURE, Posture.STANDING.ordinal());
		builder.define(DATA_GAZE_ENTITY, -1);
		builder.define(DATA_GAZE_POS, Optional.empty());
	}

	// --- synced character state -------------------------------------------------------------

	public Emotion getEmotion() {
		return Emotion.byIndex(this.entityData.get(DATA_EMOTION));
	}

	public float getEmotionIntensity() {
		return this.entityData.get(DATA_INTENSITY);
	}

	public void setEmotion(Emotion emotion, float intensity) {
		this.entityData.set(DATA_EMOTION, emotion.ordinal());
		this.entityData.set(DATA_INTENSITY, Math.round(intensity * 20.0f) / 20.0f);
	}

	/** Low byte is the gesture, the rest a counter so repeating a gesture still triggers it. */
	public int getGestureSignal() {
		return this.entityData.get(DATA_GESTURE);
	}

	public void playGesture(Gesture gesture) {
		int sequence = (this.getGestureSignal() >> 8) + 1 & 0xFFFF;
		this.entityData.set(DATA_GESTURE, sequence << 8 | gesture.ordinal());
	}

	public Posture getPosture() {
		return Posture.byIndex(this.entityData.get(DATA_POSTURE));
	}

	public void setPosture(Posture posture) {
		this.entityData.set(DATA_POSTURE, posture.ordinal());
	}

	public int getGazeEntityId() {
		return this.entityData.get(DATA_GAZE_ENTITY);
	}

	public Optional<BlockPos> getGazePosition() {
		return this.entityData.get(DATA_GAZE_POS);
	}

	public void setGaze(int entityId, @Nullable BlockPos position) {
		this.entityData.set(DATA_GAZE_ENTITY, entityId);
		this.entityData.set(DATA_GAZE_POS, Optional.ofNullable(position));
	}

	// --- mind ---------------------------------------------------------------------------------

	/** Her mind. Only exists on the server, and not while she is a motionless puppet. */
	public @Nullable AliceBrain brain() {
		if (this.brain == null && this.level() instanceof ServerLevel level && !this.isNoAi()) {
			this.brain = new AliceBrain(this, AliceSavedData.get(level.getServer()));
		}
		return this.brain;
	}

	@Override
	protected void customServerAiStep(ServerLevel level) {
		super.customServerAiStep(level);
		AliceBrain mind = this.brain();
		if (mind != null) {
			mind.tick();
		}
		if (!this.getMainHandItem().isEmpty() && this.tickCount >= this.holdingUntil) {
			this.setItemSlot(EquipmentSlot.MAINHAND, ItemStack.EMPTY);
		}
		if (this.tickCount % 50 == 0 && this.getHealth() < this.getMaxHealth() && this.tickCount - this.getLastHurtByMobTimestamp() > 100) {
			this.heal(1.0f);
		}
	}

	@Override
	public InteractionResult mobInteract(Player player, InteractionHand hand) {
		if (hand != InteractionHand.MAIN_HAND || player.isSpectator() || this.isNoAi()) {
			return InteractionResult.PASS;
		}
		if (player instanceof ServerPlayer serverPlayer) {
			AliceBrain mind = this.brain();
			if (mind != null) {
				if (player.isShiftKeyDown() && GiftTaste.isGift(player.getMainHandItem())) {
					mind.takeGift(serverPlayer);
				} else {
					mind.startConversation(serverPlayer);
				}
			}
		}
		return InteractionResult.SUCCESS;
	}

	// --- being hurt ---------------------------------------------------------------------------

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		if (this.isNoAi() || source.is(DamageTypes.IN_WALL) || source.is(DamageTypes.CRAMMING)) {
			return false;
		}
		// She can be hurt and will remember it, but losing her for good would end the story.
		boolean absolute = source.is(DamageTypeTags.BYPASSES_INVULNERABILITY);
		float bearable = absolute ? amount : Math.min(amount, this.getHealth() - 1.0f);
		if (!absolute && bearable <= 0.0f) {
			return false;
		}
		boolean hurt = super.hurtServer(level, source, bearable);
		AliceBrain mind = this.brain();
		if (hurt && mind != null) {
			this.standUp();
			if (source.getEntity() instanceof ServerPlayer player) {
				mind.noticing().onHurtByPlayer(player, amount);
			} else {
				mind.noticing().onHurt(source);
			}
		}
		return hurt;
	}

	@Override
	public boolean removeWhenFarAway(double distance) {
		return false;
	}

	@Override
	public boolean canBeLeashed() {
		return false;
	}

	@Override
	protected boolean shouldDropLoot(ServerLevel level) {
		return false;
	}

	// --- movement -----------------------------------------------------------------------------

	/** Sits down where she is, if she may, for up to this many ticks. */
	public void sitDown(int ticks) {
		this.sitUntil = this.tickCount + ticks;
	}

	public void standUp() {
		this.sitUntil = 0;
		if (this.getPosture().isSeated()) {
			this.setPosture(Posture.STANDING);
		}
	}

	public boolean wantsToSit() {
		return this.tickCount < this.sitUntil;
	}

	/** Walks right up to a player who asked for her. */
	public void comeTo(ServerPlayer player) {
		this.comingTo = player;
		this.comingUntil = this.tickCount + 300;
	}

	public @Nullable ServerPlayer comingTo() {
		if (this.comingTo != null && (this.tickCount > this.comingUntil || !this.comingTo.isAlive() || this.comingTo.level() != this.level())) {
			this.comingTo = null;
		}
		return this.comingTo;
	}

	public void arrived() {
		this.comingTo = null;
	}

	/** The spot she keeps to while waiting. */
	public BlockPos anchor() {
		if (this.anchor == null) {
			this.anchor = this.blockPosition();
		}
		return this.anchor;
	}

	public void setAnchor(BlockPos anchor) {
		this.anchor = anchor.immutable();
	}

	public void faceTowards(BlockPos pos) {
		this.faceTowards(Vec3.atCenterOf(pos), 90.0f);
	}

	/** Turns her whole body, by at most {@code step} degrees. */
	public void faceTowards(Vec3 point, float step) {
		float wanted = (float) (Mth.atan2(point.z - this.getZ(), point.x - this.getX()) * Mth.RAD_TO_DEG) - 90.0f;
		float yaw = Mth.approachDegrees(this.yBodyRot, wanted, step);
		this.setYRot(yaw);
		this.yBodyRot = yaw;
	}

	/** Holds something in her hand for a while. */
	public void holdFor(ItemStack stack, int ticks) {
		this.setItemSlot(EquipmentSlot.MAINHAND, stack.copyWithCount(1));
		this.holdingUntil = this.tickCount + ticks;
	}

	/** A small jump backwards, away from whatever gave her a fright. */
	public void startle(Vec3 from) {
		if (this.tickCount - this.lastStartle < 100 || !this.onGround()) {
			return;
		}
		this.lastStartle = this.tickCount;
		this.standUp();
		this.playGesture(Gesture.STARTLE);
		Vec3 away = this.position().subtract(from).multiply(1.0, 0.0, 1.0);
		if (away.lengthSqr() > 1.0e-4) {
			away = away.normalize().scale(0.26);
			this.setDeltaMovement(this.getDeltaMovement().add(away.x, 0.16, away.z));
			this.hurtMarked = true;
		}
	}

	@Override
	public int getMaxHeadYRot() {
		return 70;
	}

	// --- one body at a time -------------------------------------------------------------------

	/** Which of her bodies this is; see {@link AliceSavedData#generation()}. 0 is one nobody has claimed yet. */
	public int generation() {
		return this.generation;
	}

	public void setGeneration(int generation) {
		this.generation = generation;
	}

	@Override
	protected void addAdditionalSaveData(ValueOutput output) {
		super.addAdditionalSaveData(output);
		output.putInt("generation", this.generation);
		if (this.anchor != null) {
			output.store("anchor", BlockPos.CODEC, this.anchor);
		}
	}

	@Override
	protected void readAdditionalSaveData(ValueInput input) {
		super.readAdditionalSaveData(input);
		this.generation = input.getIntOr("generation", 0);
		this.anchor = input.read("anchor", BlockPos.CODEC).orElse(null);
		// A gift she was holding when the world was saved.
		if (!this.getMainHandItem().isEmpty()) {
			this.holdingUntil = 1200;
		}
	}
}
