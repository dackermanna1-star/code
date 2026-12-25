package net.alicemod.entity;

import java.util.Optional;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.minecraft.core.BlockPos;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.level.Level;
import org.jspecify.annotations.Nullable;

public class AliceEntity extends PathfinderMob {
	private static final EntityDataAccessor<Integer> DATA_EMOTION = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Float> DATA_INTENSITY = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.FLOAT);
	private static final EntityDataAccessor<Integer> DATA_GESTURE = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Integer> DATA_POSTURE = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Integer> DATA_GAZE_ENTITY = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Optional<BlockPos>> DATA_GAZE_POS = SynchedEntityData.defineId(AliceEntity.class, EntityDataSerializers.OPTIONAL_BLOCK_POS);

	/** Slot for the client's animation state. The server never touches it. */
	public @Nullable Object clientData;

	public AliceEntity(EntityType<? extends AliceEntity> type, Level level) {
		super(type, level);
	}

	public static AttributeSupplier.Builder createAttributes() {
		return PathfinderMob.createMobAttributes()
			.add(Attributes.MAX_HEALTH, 30.0)
			.add(Attributes.MOVEMENT_SPEED, 0.3)
			.add(Attributes.FOLLOW_RANGE, 40.0)
			.add(Attributes.STEP_HEIGHT, 1.0);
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
}
