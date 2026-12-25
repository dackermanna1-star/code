package dev.fullstop.entity;

import dev.fullstop.Fx;
import dev.fullstop.Hero;
import dev.fullstop.ModContent;
import dev.fullstop.ModSounds;
import dev.fullstop.Net;
import java.util.EnumSet;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerBossEvent;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.util.Mth;
import net.minecraft.world.BossEvent;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.RandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.animal.golem.IronGolem;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/**
 * The Run-On: a colossus of slate and scribble that keeps healing because it refuses to finish.
 * Ordinary weapons barely slow it down. It needs a full stop.
 */
public class RunOnEntity extends Monster {
	public static final int IDLE = 0, SLAM = 1, SWIPE = 2, ROAR = 3;
	public static final int SLAM_TICKS = 34, SLAM_HIT = 17, SWIPE_TICKS = 22, SWIPE_HIT = 10, ROAR_TICKS = 50;
	/** Matches boss/death.ogg: it cracks for three seconds, then goes. */
	public static final int DEATH_TICKS = 59;

	private static final EntityDataAccessor<Integer> ACTION = SynchedEntityData.defineId(RunOnEntity.class, EntityDataSerializers.INT);

	private final ServerBossEvent bar = (ServerBossEvent) new ServerBossEvent(Component.empty(), BossEvent.BossBarColor.PURPLE, BossEvent.BossBarOverlay.PROGRESS).setDarkenScreen(true);
	/** Ticks since the current action began; runs on both sides. */
	public int actionTicks;
	private int slamCooldown = 60;
	private Vec3 deathPush = Vec3.ZERO;

	public RunOnEntity(EntityType<? extends RunOnEntity> type, Level level) {
		super(type, level);
		this.xpReward = 1200;
		this.setPersistenceRequired();
	}

	public static AttributeSupplier.Builder createAttributes() {
		return Monster.createMonsterAttributes()
			.add(Attributes.MAX_HEALTH, 1000)
			.add(Attributes.ARMOR, 20)
			.add(Attributes.MOVEMENT_SPEED, 0.3)
			.add(Attributes.ATTACK_DAMAGE, 24)
			.add(Attributes.KNOCKBACK_RESISTANCE, 1)
			.add(Attributes.FOLLOW_RANGE, 72)
			.add(Attributes.STEP_HEIGHT, 3);
	}

	public static void summon(ServerLevel level, Vec3 at) {
		BlockPos ground = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(at));
		RunOnEntity boss = ModContent.RUN_ON.create(level, EntitySpawnReason.MOB_SUMMONED);
		if (boss == null) return;
		boss.snapTo(ground.getX() + 0.5, ground.getY(), ground.getZ() + 0.5, level.random.nextFloat() * 360, 0);
		level.addFreshEntity(boss);
		boss.act(ROAR);
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
		super.defineSynchedData(builder);
		builder.define(ACTION, IDLE);
	}

	public int action() {
		return this.entityData.get(ACTION);
	}

	private void act(int action) {
		this.entityData.set(ACTION, action);
		this.actionTicks = 0;
	}

	@Override
	public void onSyncedDataUpdated(EntityDataAccessor<?> key) {
		super.onSyncedDataUpdated(key);
		if (ACTION.equals(key)) this.actionTicks = 0;
	}

	@Override
	protected void registerGoals() {
		this.goalSelector.addGoal(1, new Stalk());
		this.goalSelector.addGoal(5, new RandomStrollGoal(this, 0.7));
		this.goalSelector.addGoal(6, new LookAtPlayerGoal(this, Player.class, 32));
		this.targetSelector.addGoal(1, new HurtByTargetGoal(this));
		this.targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, false));
		this.targetSelector.addGoal(3, new NearestAttackableTargetGoal<>(this, IronGolem.class, false));
	}

	/** Lumber toward the target and pick an attack when in reach. */
	private class Stalk extends Goal {
		Stalk() {
			this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
		}

		@Override
		public boolean canUse() {
			return RunOnEntity.this.getTarget() != null && RunOnEntity.this.getTarget().isAlive();
		}

		@Override
		public boolean requiresUpdateEveryTick() {
			return true;
		}

		@Override
		public void tick() {
			RunOnEntity me = RunOnEntity.this;
			LivingEntity t = me.getTarget();
			if (t == null) return;
			me.getLookControl().setLookAt(t, 20, 30);
			if (me.action() != IDLE) {
				me.getNavigation().stop();
				return;
			}
			double d = me.position().subtract(t.position()).horizontalDistance();
			if (d < 9 && me.slamCooldown <= 0) {
				me.act(SLAM);
				me.slamCooldown = 90;
			} else if (d < 5.2) {
				me.act(SWIPE);
			} else if (me.tickCount % 5 == 0) {
				me.getNavigation().moveTo(t, 1);
			}
		}
	}

	@Override
	protected void customServerAiStep(ServerLevel level) {
		super.customServerAiStep(level);
		if (this.slamCooldown > 0) this.slamCooldown--;
		if (this.tickCount % 2 == 0) this.heal(1);          // "...and then, and then, and then..."
		this.bar.setProgress(this.getHealth() / this.getMaxHealth());
		if (this.tickCount % 30 == 1) {
			MutableComponent name = this.getType().getDescription().copy();
			for (int i = 0; i < this.tickCount / 30 % 5; i++) name.append(Component.translatable("entity.fullstop.run_on.and_then"));
			this.bar.setName(name);
		}
		int a = this.action();
		if (a == ROAR && this.actionTicks == 8) Net.fx(level, Fx.BOSS_ROAR, this.getEyePosition(), this.getLookAngle(), 1, this);
		if (a == SLAM && this.actionTicks == SLAM_HIT) {
			Vec3 at = this.position().add(this.getLookAngle().horizontal().normalize().scale(4));
			Net.fx(level, Fx.BOSS_SLAM, at, new Vec3(0, 1, 0), 1, this);
			this.smash(level, new AABB(at, at).inflate(8, 3, 8), 1.4F);
		}
		if (a == SWIPE && this.actionTicks == SWIPE_HIT) {
			Vec3 at = this.position().add(this.getLookAngle().horizontal().normalize().scale(3.5));
			this.smash(level, new AABB(at, at).inflate(4, 6, 4), 0.7F);
		}
		if (a != IDLE && this.actionTicks >= (a == SLAM ? SLAM_TICKS : a == SWIPE ? SWIPE_TICKS : ROAR_TICKS)) this.act(IDLE);
	}

	private void smash(ServerLevel level, AABB area, float lift) {
		for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, area, e -> e != this && e.isAlive())) {
			if (e.hurtServer(level, this.damageSources().mobAttack(this), (float) this.getAttributeValue(Attributes.ATTACK_DAMAGE))) {
				Vec3 out = e.position().subtract(this.position()).horizontal().normalize();
				e.push(out.x * 1.2, lift, out.z * 1.2);
				e.hurtMarked = true;
			}
		}
	}

	@Override
	public void tick() {
		super.tick();
		this.actionTicks++;
	}

	/** Swords, arrows, TNT: noted, and then, and then... */
	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		if (source.getEntity() instanceof Player p && Hero.is(p)) return super.hurtServer(level, source, amount);
		return super.hurtServer(level, source, Math.min(amount, 14));
	}

	public void finishedBy(ServerPlayer hero, Vec3 dir) {
		if (!this.isAlive()) return;
		this.deathPush = dir.horizontal().normalize().scale(0.9);
		this.invulnerableTime = 0;
		DamageSource src = hero.damageSources().playerAttack(hero);
		super.hurtServer(hero.level(), src, 1_000_000);
		if (this.isAlive()) {
			this.setHealth(0);
			this.die(src);
		}
		this.bar.setProgress(0);
		this.bar.setName(Component.translatable("entity.fullstop.run_on.finished"));
		Net.fx(hero.level(), Fx.BOSS_BREAKING, this.getBoundingBox().getCenter(), dir, 1, this);
	}

	@Override
	protected void tickDeath() {
		this.deathTime++;
		if (!(this.level() instanceof ServerLevel level)) return;
		this.setDeltaMovement(this.deathPush.scale(Math.pow(0.86, this.deathTime)).add(0, this.getDeltaMovement().y, 0));
		this.hurtMarked = true;
		if (this.deathTime == 1 && this.bar.getProgress() > 0) Net.fx(level, Fx.BOSS_BREAKING, this.getBoundingBox().getCenter(), this.getLookAngle(), 1, this);
		if (this.deathTime >= DEATH_TICKS) {
			Net.fx(level, Fx.BOSS_DEATH, this.getBoundingBox().getCenter(), new Vec3(0, 1, 0), 1, this);
			this.remove(RemovalReason.KILLED);
		}
	}

	@Override
	protected void playStepSound(BlockPos pos, BlockState state) {
		this.playSound(ModSounds.BOSS_STEP, 1.4F, 0.9F + this.random.nextFloat() * 0.2F);
		if (this.level() instanceof ServerLevel level) Net.fx(level, Fx.BOSS_STEP, this.position(), new Vec3(0, 1, 0), 1, this);
	}

	@Override
	protected float nextStep() {
		return this.moveDist + 2.4F;
	}

	@Override
	protected SoundEvent getHurtSound(DamageSource source) {
		return null;
	}

	@Override
	protected SoundEvent getDeathSound() {
		return null;
	}

	@Override
	public int getMaxHeadYRot() {
		return 40;
	}

	@Override
	public boolean isPushable() {
		return false;
	}

	@Override
	protected void doPush(Entity other) {
		if (!(other instanceof RunOnEntity)) super.doPush(other);
	}

	@Override
	public boolean removeWhenFarAway(double distance) {
		return false;
	}

	@Override
	public void startSeenByPlayer(ServerPlayer player) {
		super.startSeenByPlayer(player);
		this.bar.addPlayer(player);
	}

	@Override
	public void stopSeenByPlayer(ServerPlayer player) {
		super.stopSeenByPlayer(player);
		this.bar.removePlayer(player);
	}

	/** 0..1 while the body is coming apart. */
	public float breaking(float partial) {
		return this.deathTime <= 0 ? 0 : Mth.clamp((this.deathTime + partial) / DEATH_TICKS, 0, 1);
	}
}
