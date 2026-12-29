package dev.criticality.entity;

import dev.criticality.block.DeviceSettings;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.detonation.DetonationManager;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModEntities;
import dev.criticality.registry.ModRegistries;
import dev.criticality.registry.ModSounds;
import net.minecraft.core.BlockPos;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityReference;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.TraceableEntity;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** A live device: either counting down where it stood, or falling towards its burst height. */
public final class NuclearDeviceEntity extends Entity implements TraceableEntity {
	private static final EntityDataAccessor<Integer> FUSE = SynchedEntityData.defineId(NuclearDeviceEntity.class, EntityDataSerializers.INT);
	private static final EntityDataAccessor<Boolean> DROPPED = SynchedEntityData.defineId(NuclearDeviceEntity.class, EntityDataSerializers.BOOLEAN);
	private static final EntityDataAccessor<BlockState> CASING = SynchedEntityData.defineId(NuclearDeviceEntity.class, EntityDataSerializers.BLOCK_STATE);

	private DeviceSettings settings = DeviceSettings.of(ModRegistries.LITTLE_BOY);
	/** Height above ground at which a dropped device goes off. */
	private float burstHeight;
	private @Nullable EntityReference<LivingEntity> owner;

	public NuclearDeviceEntity(EntityType<? extends NuclearDeviceEntity> type, Level level) {
		super(type, level);
		this.blocksBuilding = true;
	}

	/** A device armed in place. */
	public static NuclearDeviceEntity armed(ServerLevel level, BlockPos pos, BlockState casing, DeviceSettings settings, @Nullable LivingEntity igniter) {
		NuclearDeviceEntity entity = new NuclearDeviceEntity(ModEntities.DEVICE, level);
		entity.setPos(pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5);
		entity.setYRot(casing.getValue(NuclearDeviceBlock.FACING).toYRot());
		entity.settings = settings;
		entity.entityData.set(CASING, casing);
		entity.entityData.set(FUSE, Math.max(settings.fuseTicks(), 1));
		entity.owner = EntityReference.of(igniter);
		keepLoaded(level, pos);
		return entity;
	}

	/** An air-dropped device which bursts {@code burstHeight} blocks above the ground. */
	public static NuclearDeviceEntity dropped(ServerLevel level, Vec3 from, BlockState casing, DeviceSettings settings, float burstHeight, @Nullable LivingEntity source) {
		NuclearDeviceEntity entity = new NuclearDeviceEntity(ModEntities.DEVICE, level);
		entity.setPos(from);
		entity.setYRot(level.random.nextFloat() * 360.0F);
		entity.settings = settings;
		entity.burstHeight = burstHeight;
		entity.entityData.set(CASING, casing);
		entity.entityData.set(DROPPED, true);
		entity.entityData.set(FUSE, DeviceSettings.MAX_FUSE);
		entity.owner = EntityReference.of(source);
		keepLoaded(level, entity.blockPosition());
		return entity;
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
		builder.define(FUSE, DeviceSettings.DEFAULT_FUSE);
		builder.define(DROPPED, false);
		builder.define(CASING, ModBlocks.LITTLE_BOY.defaultBlockState());
	}

	public BlockState casing() {
		return entityData.get(CASING);
	}

	public int fuse() {
		return entityData.get(FUSE);
	}

	public boolean isDropped() {
		return entityData.get(DROPPED);
	}

	@Override
	public void tick() {
		super.tick();
		applyGravity();
		move(MoverType.SELF, getDeltaMovement());
		setDeltaMovement(getDeltaMovement().scale(0.985));
		if (onGround()) {
			setDeltaMovement(getDeltaMovement().multiply(0.6, -0.1, 0.6));
		}
		if (!(level() instanceof ServerLevel server)) {
			return;
		}
		if (tickCount % 20 == 0) {
			keepLoaded(server, blockPosition());
		}
		int fuse = fuse() - 1;
		entityData.set(FUSE, fuse);
		if (isDropped()) {
			int ground = server.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, getBlockX(), getBlockZ());
			if (getY() - ground <= burstHeight || onGround() || fuse <= 0) {
				detonate(server);
			}
			return;
		}
		if (fuse <= 0) {
			detonate(server);
		} else if (fuse % beepInterval(fuse) == 0) {
			server.playSound(null, getX(), getY(), getZ(), ModSounds.DEVICE_BEEP, SoundSource.BLOCKS, 1.0F, fuse < 60 ? 1.12F : 1.0F);
		}
	}

	private static void keepLoaded(ServerLevel level, BlockPos pos) {
		level.getChunkSource().addTicketWithRadius(ModRegistries.DEVICE_TICKET, new ChunkPos(pos), 2);
	}

	private static int beepInterval(int fuse) {
		return fuse > 200 ? 20 : fuse > 60 ? 10 : fuse > 20 ? 5 : 2;
	}

	private void detonate(ServerLevel level) {
		DetonationManager manager = DetonationManager.of(level);
		if (manager.isBusy()) {
			// Wait for a free slot rather than vanish without effect.
			entityData.set(FUSE, 20);
			return;
		}
		discard();
		ResourceKey<DetonationProfile> profile = settings.profile();
		Vec3 at = position().add(0.0, getBbHeight() * 0.5, 0.0);
		manager.detonate(level, profile, at, settings.scale(), getOwner());
	}

	@Override
	public @Nullable LivingEntity getOwner() {
		return EntityReference.getLivingEntity(owner, level());
	}

	@Override
	protected double getDefaultGravity() {
		return 0.045;
	}

	@Override
	protected MovementEmission getMovementEmission() {
		return MovementEmission.NONE;
	}

	@Override
	public boolean isPickable() {
		return !isRemoved();
	}

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		return false;
	}

	@Override
	protected void addAdditionalSaveData(ValueOutput output) {
		output.store("profile", ResourceKey.codec(ModRegistries.DEVICE), settings.profile());
		output.putFloat("scale", settings.scale());
		output.putInt("fuse", fuse());
		output.putFloat("burst_height", burstHeight);
		output.putBoolean("dropped", isDropped());
		output.store("casing", BlockState.CODEC, casing());
		EntityReference.store(owner, output, "owner");
	}

	@Override
	protected void readAdditionalSaveData(ValueInput input) {
		settings = new DeviceSettings(
				input.read("profile", ResourceKey.codec(ModRegistries.DEVICE)).orElse(ModRegistries.LITTLE_BOY),
				input.getFloatOr("scale", 1.0F),
				input.getIntOr("fuse", DeviceSettings.DEFAULT_FUSE));
		entityData.set(FUSE, settings.fuseTicks());
		burstHeight = input.getFloatOr("burst_height", 0.0F);
		entityData.set(DROPPED, input.getBooleanOr("dropped", false));
		// A different or missing block would leave the renderer without a casing.
		entityData.set(CASING, input.read("casing", BlockState.CODEC).filter(s -> s.getBlock() instanceof NuclearDeviceBlock)
				.orElse(ModBlocks.LITTLE_BOY.defaultBlockState()));
		owner = EntityReference.read(input, "owner");
	}
}
