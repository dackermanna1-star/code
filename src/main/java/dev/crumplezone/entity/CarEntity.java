package dev.crumplezone.entity;

import java.util.List;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.config.Config;
import dev.crumplezone.net.CarActionPayload;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarFrame;
import dev.crumplezone.net.CarInputPayload;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.physics.CarSim;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Wheel;
import dev.crumplezone.registry.ModItems;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.InterpolationHandler;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.entity.vehicle.DismountHelper;
import net.minecraft.world.item.DyeItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.component.DyedItemColor;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * A car in the world. On the server it owns a simulation that {@link CarManager} advances; on the client it is a shell
 * around whatever shape the server last described.
 */
public final class CarEntity extends Entity {
	private static final EntityDataAccessor<Integer> PAINT = SynchedEntityData.defineId(CarEntity.class, EntityDataSerializers.INT);

	/** Client-side behaviour, installed by the client entrypoint. */
	public interface ClientHooks {
		void tick(CarEntity car);

		boolean pickable(CarEntity car);

		void removed(CarEntity car);

		/** Turns a rider's view along with the car. */
		void turnRider(CarEntity car, Entity rider);
	}

	@Nullable
	public static ClientHooks clientHooks;

	public final CarSpec spec;
	/** Null on the client. */
	@Nullable
	public final CarSim sim;
	/** The client's rendering state. */
	@Nullable
	public Object client;
	/** Shape as of the last tick, on either side. */
	@Nullable
	public CarFrame frame;
	private Hull hull;
	private CarFrame hullOf;
	/** Extents relative to the entity's position. */
	private AABB extents = new AABB(-1.2, -0.6, -1.2, 1.2, 1, 1.2);

	// Server state.
	int lights;
	boolean left, right, horn, burnt;
	int unattended;
	boolean placed;
	boolean jumped = true;
	@Nullable
	private float[] savedShape;
	Vec3 settled = Vec3.ZERO;
	long groundPrint;
	final java.util.ArrayList<CarFrame> samples = new java.util.ArrayList<>();
	final java.util.ArrayList<CarEvent> events = new java.util.ArrayList<>();
	final boolean[] wasFlat = new boolean[4];
	int statusSent;
	boolean statusDirty = true;

	public CarEntity(EntityType<? extends CarEntity> type, Level level, CarSpec spec) {
		super(type, level);
		this.spec = spec;
		this.noPhysics = true;
		this.setNoGravity(true);
		this.entityData.set(PAINT, spec.paint);

		if (level.isClientSide()) {
			this.sim = null;
		} else {
			this.sim = new CarSim(CarModel.of(spec));
			this.sim.owner = this;
		}
	}

	public CarModel model() {
		return CarModel.of(this.spec);
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
		builder.define(PAINT, 0xffffff);
	}

	public int paint() {
		return this.entityData.get(PAINT);
	}

	public void setPaint(int rgb) {
		this.entityData.set(PAINT, rgb & 0xffffff);
	}

	@Nullable
	public LivingEntity driver() {
		return this.getFirstPassenger() instanceof LivingEntity living ? living : null;
	}

	// ---- Shape and position -------------------------------------------------------------------------------------

	/** Adopts a new shape, moving the entity and its bounds to fit. */
	public void follow(CarFrame f) {
		this.frame = f;
		CarModel m = this.model();
		double lift = 0.62 - m.frameY;
		double x = f.x + f.axes[3] * lift;
		double y = f.y + f.axes[4] * lift;
		double z = f.z + f.axes[5] * lift;
		float minX = 0;
		float minY = 0;
		float minZ = 0;
		float maxX = 0;
		float maxY = 0;
		float maxZ = 0;

		for (int i = 0; i < f.px.length; i++) {
			float px = f.px[i];
			float py = f.py[i];
			float pz = f.pz[i];

			if (Math.abs(px) < 12 && Math.abs(py) < 12 && Math.abs(pz) < 12) {
				minX = Math.min(minX, px);
				maxX = Math.max(maxX, px);
				minY = Math.min(minY, py);
				maxY = Math.max(maxY, py);
				minZ = Math.min(minZ, pz);
				maxZ = Math.max(maxZ, pz);
			}
		}

		double dx = f.x - x;
		double dy = f.y - y;
		double dz = f.z - z;
		this.extents = new AABB(minX + dx - 0.1, minY + dy - 0.1, minZ + dz - 0.1, maxX + dx + 0.1, maxY + dy + 0.1, maxZ + dz + 0.1);
		this.setPos(x, y, z);
		this.setYRot((float) Math.toDegrees(Math.atan2(-f.axes[6], f.axes[8])));
		this.setXRot((float) -Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, f.axes[7])))));
	}

	@Override
	protected AABB makeBoundingBox(Vec3 at) {
		return this.extents == null ? super.makeBoundingBox(at) : this.extents.move(at);
	}

	/** Collision shape for walking entities, or null before the shape is known. */
	@Nullable
	public Hull hull() {
		if (this.frame == null) {
			return null;
		}

		if (this.hullOf != this.frame) {
			this.hull = new Hull(this.model(), this.frame);
			this.hullOf = this.frame;
		}

		return this.hull;
	}

	/** World position of a point in factory coordinates, going by the cabin. */
	public Vec3 point(double lx, double ly, double lz) {
		if (this.frame == null) {
			return this.position();
		}

		CarModel m = this.model();
		return point(m, this.frame, lx, ly, lz);
	}

	public static Vec3 point(CarModel m, CarFrame f, double lx, double ly, double lz) {
		double a = lx - m.frameX;
		double b = ly - m.frameY;
		double c = lz - m.frameZ;
		float[] r = f.axes;
		return new Vec3(f.x + r[0] * a + r[3] * b + r[6] * c, f.y + r[1] * a + r[4] * b + r[7] * c, f.z + r[2] * a + r[5] * b + r[8] * c);
	}

	/** The server's word on where the car is arrives by another route. */
	@Override
	public InterpolationHandler getInterpolation() {
		return this.level().isClientSide() && this.frame != null ? new InterpolationHandler(this) {
			@Override
			public void interpolateTo(Vec3 to, float yaw, float pitch) {
			}
		} : null;
	}

	@Override
	public void tick() {
		if (this.level().isClientSide()) {
			if (clientHooks != null) {
				clientHooks.tick(this);
			}
		} else {
			this.checkBelowWorld();
		}

		this.firstTick = false;
	}

	@Override
	public void onClientRemoval() {
		if (clientHooks != null) {
			clientHooks.removed(this);
		}
	}

	// ---- People -------------------------------------------------------------------------------------------------

	@Override
	protected boolean canAddPassenger(Entity passenger) {
		return this.getPassengers().size() < this.spec.seats();
	}

	@Override
	protected void positionRider(Entity rider, Entity.MoveFunction move) {
		int seat = Math.max(0, this.getPassengers().indexOf(rider));
		double[] s = this.model().seats[Math.min(seat, this.model().seats.length - 1)];
		Vec3 at = this.point(s[0], s[1], s[2]);
		Vec3 hip = rider.getVehicleAttachmentPoint(this);
		move.accept(rider, at.x - hip.x, at.y - hip.y, at.z - hip.z);
		rider.fallDistance = 0;

		if (this.level().isClientSide() && clientHooks != null) {
			clientHooks.turnRider(this, rider);
		}
	}

	@Override
	public Vec3 getDismountLocationForPassenger(LivingEntity rider) {
		double[] s = this.model().seats[Math.min(Math.max(0, this.getPassengers().indexOf(rider)), this.model().seats.length - 1)];
		double side = this.spec.width / 2 + 0.55;
		double near = s[0] >= 0 ? side : -side;
		double[][] tries = {{near, s[2]}, {-near, s[2]}, {0, this.spec.back() - 0.6}, {0, this.spec.front() + 0.6}, {near, s[2] - 1.2}, {near, s[2] + 1.2}};

		for (Pose pose : rider.getDismountPoses()) {
			for (double[] t : tries) {
				Vec3 beside = this.point(t[0], 0.3, t[1]);

				for (double up = 0; up < 2.6; up += 0.5) {
					Vec3 at = new Vec3(beside.x, beside.y + up, beside.z);

					if (DismountHelper.canDismountTo(this.level(), at, rider, pose)) {
						rider.setPose(pose);
						return at;
					}
				}
			}
		}

		return new Vec3(this.getX(), this.getBoundingBox().maxY, this.getZ());
	}

	@Override
	protected void removePassenger(Entity rider) {
		super.removePassenger(rider);

		if (this.sim != null && !this.isRemoved()) {
			// Jumping out of a moving car is exactly as good an idea as it sounds.
			rider.setDeltaMovement(this.sim.velX / 20, this.sim.velY / 20, this.sim.velZ / 20);
			rider.hurtMarked = true;
			this.statusDirty = true;
		}
	}

	@Override
	protected void addPassenger(Entity rider) {
		super.addPassenger(rider);

		if (this.sim != null) {
			this.statusDirty = true;

			if (rider == this.driver() && !this.sim.drivetrain.running) {
				this.sim.drivetrain.start();
				this.sim.wake();
			}
		}
	}

	@Override
	public InteractionResult interact(Player player, InteractionHand hand) {
		ItemStack stack = player.getItemInHand(hand);

		if (stack.is(ModItems.WRENCH)) {
			if (this.level() instanceof ServerLevel level) {
				if (player.isSecondaryUseActive()) {
					this.pack(level, player);
				} else {
					this.repair();
					stack.hurtAndBreak(1, player, hand);
					level.playSound(null, this.getX(), this.getY(), this.getZ(), SoundEvents.SMITHING_TABLE_USE, SoundSource.PLAYERS, 1, 1);
				}
			}

			return InteractionResult.SUCCESS;
		} else if (stack.getItem() instanceof DyeItem dye) {
			if (!this.level().isClientSide()) {
				this.setPaint(dye.getDyeColor().getTextureDiffuseColor());
				this.burnt = false;
				this.statusDirty = true;
				stack.consume(1, player);
				this.level().playSound(null, this.getX(), this.getY(), this.getZ(), SoundEvents.DYE_USE, SoundSource.PLAYERS, 1, 1);
			}

			return InteractionResult.SUCCESS;
		} else if (stack.is(Items.WATER_BUCKET) && this.sim != null && this.sim.fire > 0) {
			this.sim.fire = 0;
			this.statusDirty = true;
			this.level().playSound(null, this.getX(), this.getY(), this.getZ(), SoundEvents.FIRE_EXTINGUISH, SoundSource.PLAYERS, 1, 1);
			return InteractionResult.SUCCESS;
		} else if (player.isSecondaryUseActive() || player.isPassenger() || this.getPassengers().size() >= this.spec.seats()) {
			return InteractionResult.PASS;
		}

		if (!this.level().isClientSide() && !player.startRiding(this)) {
			return InteractionResult.PASS;
		}

		return InteractionResult.SUCCESS;
	}

	private void pack(ServerLevel level, Player player) {
		this.ejectPassengers();
		ItemStack item = this.asItem();
		this.discard();

		if (!player.getInventory().add(item)) {
			this.spawnAtLocation(level, item);
		}
	}

	public ItemStack asItem() {
		ItemStack stack = new ItemStack(ModItems.car(this.spec));

		if (this.paint() != this.spec.paint) {
			stack.set(DataComponents.DYED_COLOR, new DyedItemColor(this.paint()));
		}

		if (this.hasCustomName()) {
			stack.set(DataComponents.CUSTOM_NAME, this.getCustomName());
		}

		return stack;
	}

	@Override
	public ItemStack getPickResult() {
		return this.asItem();
	}

	// ---- Driving ------------------------------------------------------------------------------------------------

	public void input(CarInputPayload in) {
		var c = this.sim.controls;
		c.forward = Math.max(0, in.forward() / 127.0);
		c.backward = Math.max(0, in.backward() / 127.0);
		c.steer = Math.max(-1, Math.min(1, in.steer() / 127.0));
		c.handbrake = (in.flags() & CarInputPayload.HANDBRAKE) != 0;
		boolean horn = (in.flags() & CarInputPayload.HORN) != 0;

		if (horn != this.horn) {
			this.horn = horn;
			this.statusDirty = true;
		}

		if (c.forward > 0.05 || c.backward > 0.05 || Math.abs(c.steer) > 0.05) {
			this.sim.wake();

			if (!this.sim.drivetrain.running && c.forward > 0.05 && this.tickCount % 20 == 0) {
				this.sim.drivetrain.start();
			}
		}
	}

	public void action(CarActionPayload.Action action, ServerPlayer player) {
		var d = this.sim.drivetrain;
		var c = this.sim.controls;
		this.statusDirty = true;

		switch (action) {
			case SHIFT_UP, SHIFT_DOWN -> {
				if (!c.manual) {
					c.manual = true;
					player.displayClientMessage(Component.translatable("crumplezone.manual"), true);
				}

				d.shiftTo(d.gear + (action == CarActionPayload.Action.SHIFT_UP ? 1 : -1));
				this.sim.wake();
			}
			case TRANSMISSION -> {
				c.manual = !c.manual;

				if (!c.manual && d.gear == 0) {
					d.shiftTo(1);
				}

				player.displayClientMessage(Component.translatable(c.manual ? "crumplezone.manual" : "crumplezone.automatic"), true);
			}
			case ASSISTS -> {
				c.assists = !c.assists;
				player.displayClientMessage(Component.translatable(c.assists ? "crumplezone.assists_on" : "crumplezone.assists_off"), true);
			}
			case ENGINE -> {
				if (d.running) {
					d.stop();
				} else {
					d.start();
				}

				this.sim.wake();
			}
			case LIGHTS -> this.lights = (this.lights + 1) % 3;
			case LEFT -> {
				this.left = !this.left || this.right;
				this.right = false;
			}
			case RIGHT -> {
				this.right = !this.right || this.left;
				this.left = false;
			}
			case HAZARDS -> {
				boolean on = !(this.left && this.right);
				this.left = on;
				this.right = on;
			}
			case RECOVER -> {
				if (player.isCreative()) {
					this.repair();
				} else if (Math.abs(this.sim.speed) < 3) {
					this.sim.upright();
				}

				this.jumped = true;
			}
			case SLOW_MOTION -> {
				if (Config.world().anyoneCanSlowTime || CarManager.mayCommand(player)) {
					CarManager.toggleSlowMotion(player.level().getServer());
				} else {
					player.displayClientMessage(Component.translatable("crumplezone.not_allowed"), true);
				}
			}
		}
	}

	public void repair() {
		this.ensurePlaced();
		this.sim.repair();
		this.burnt = false;
		this.jumped = true;
		this.statusDirty = true;
		java.util.Arrays.fill(this.wasFlat, false);

		if (this.driver() != null) {
			this.sim.drivetrain.start();
		}
	}

	/** Sends the car off along its nose at a speed in metres per second. */
	public void launch(double speed) {
		this.ensurePlaced();
		this.sim.setVelocity(this.sim.fwdX * speed, this.sim.fwdY * speed, this.sim.fwdZ * speed);
	}

	int flags() {
		return (this.lights == 1 ? CarStatus.LOW_BEAM : this.lights == 2 ? CarStatus.LOW_BEAM | CarStatus.HIGH_BEAM : 0) | (this.left ? CarStatus.LEFT : 0)
				| (this.right ? CarStatus.RIGHT : 0) | (this.horn ? CarStatus.HORN : 0) | (this.burnt ? CarStatus.BURNT : 0);
	}

	// ---- Harm ---------------------------------------------------------------------------------------------------

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		if (this.isRemoved() || !this.placed || source.getDirectEntity() == this) {
			return false;
		}

		Vec3 from = source.getSourcePosition();

		if (source.is(DamageTypeTags.IS_EXPLOSION)) {
			if (from != null) {
				this.sim.blast(from.x, from.y - 0.4, from.z, amount * 1.5);
			}

			return true;
		}

		if (source.getDirectEntity() instanceof Player player) {
			if (player.isCreative() && player.isSecondaryUseActive()) {
				this.ejectPassengers();
				this.discard();
				return true;
			}

			Vec3 eye = player.getEyePosition();
			Vec3 look = player.getLookAngle();
			Hull hull = this.hull();
			Vec3 at = hull == null ? null : hull.clip(eye, eye.add(look.scale(6)));

			if (at != null) {
				this.strike(at, look, 50 + amount * 28);
			}

			return true;
		} else if (source.getDirectEntity() instanceof Projectile shot) {
			Vec3 v = shot.getDeltaMovement();
			this.strike(shot.position(), v.lengthSqr() > 0 ? v.normalize() : Vec3.ZERO, 20 + amount * 12);
			return true;
		}

		return false;
	}

	private void strike(Vec3 at, Vec3 direction, double impulse) {
		this.sim.strike(at.x, at.y, at.z, direction.x * impulse, direction.y * impulse, direction.z * impulse);
		this.events.add(new CarEvent(CarEvent.Kind.IMPACT, (float) impulse * 3, at.x, at.y, at.z, dev.crumplezone.physics.Surface.METAL.ordinal()));
	}

	@Override
	public void push(double x, double y, double z) {
	}

	@Override
	public void push(Entity other) {
	}

	@Override
	public boolean isPickable() {
		return !this.isRemoved() && (!this.level().isClientSide() || clientHooks == null || clientHooks.pickable(this));
	}

	@Override
	public boolean canUsePortal(boolean force) {
		return false;
	}

	@Override
	public boolean shouldRenderAtSqrDistance(double distance) {
		return distance < 256 * 256;
	}

	@Override
	public SoundSource getSoundSource() {
		return SoundSource.PLAYERS;
	}

	@Override
	public void startSeenByPlayer(ServerPlayer player) {
		CarManager.introduce(this, player);
	}

	// ---- Placement and saving -----------------------------------------------------------------------------------

	/** Gives the simulation its position. Waits until first needed, since commands move entities after creating them. */
	void ensurePlaced() {
		if (this.placed) {
			if (this.position().distanceToSqr(this.settled) > 1e-6) {
				// Something other than physics moved the entity: a teleport, or a rotation of the structure it is part of.
				Vec3 d = this.position().subtract(this.settled);
				this.sim.body.translate(d.x, d.y, d.z);
				this.sim.updateFrame();
				this.jumped = true;
				this.sim.wake();
				this.settle();
			}

			return;
		}

		this.placed = true;
		SoftBody b = this.sim.body;

		if (this.savedShape != null && this.savedShape.length == b.n * 3) {
			for (int i = 0; i < b.n; i++) {
				b.px[i] = this.getX() + this.savedShape[i * 3];
				b.py[i] = this.getY() + this.savedShape[i * 3 + 1];
				b.pz[i] = this.getZ() + this.savedShape[i * 3 + 2];
			}

			for (Wheel w : this.sim.wheels) {
				w.locate(b);
			}
		} else {
			this.sim.place(this.getX(), this.getY() + 0.06, this.getZ(), Math.toRadians(this.getYRot()));
		}

		this.savedShape = null;
		this.sim.updateFrame();
		this.settle();
	}

	/** Brings the entity to where the simulation is. */
	void settle() {
		this.follow(CarFrame.of(this.sim));
		this.settled = this.position();
	}

	@Override
	protected void addAdditionalSaveData(ValueOutput out) {
		out.putInt("Paint", this.paint());
		out.putInt("Lights", this.lights);
		out.putBoolean("Burnt", this.burnt);

		if (this.sim == null || !this.placed) {
			return;
		}

		SoftBody b = this.sim.body;
		int[] shape = new int[b.n * 3];

		for (int i = 0; i < b.n; i++) {
			shape[i * 3] = Float.floatToRawIntBits((float) (b.px[i] - this.getX()));
			shape[i * 3 + 1] = Float.floatToRawIntBits((float) (b.py[i] - this.getY()));
			shape[i * 3 + 2] = Float.floatToRawIntBits((float) (b.pz[i] - this.getZ()));
		}

		out.putIntArray("Shape", shape);
		int[] rest = new int[b.rest.length];

		for (int i = 0; i < rest.length; i++) {
			// Snapped beams are marked by a negative length.
			rest[i] = Float.floatToRawIntBits((float) (b.broken[i] ? -1 : b.rest[i]));
		}

		out.putIntArray("Beams", rest);
		int[] wheels = new int[4 * 7];

		for (int i = 0; i < 4; i++) {
			Wheel w = this.sim.wheels[i];
			int bits = (w.flat ? 64 : 0) | (w.detached ? 128 : 0);

			for (int k = 0; k < 6; k++) {
				bits |= w.linkBroken[k] ? 1 << k : 0;
				wheels[i * 7 + 1 + k] = Float.floatToRawIntBits((float) w.linkRest[k]);
			}

			wheels[i * 7] = bits;
		}

		out.putIntArray("Wheels", wheels);
		out.putFloat("EngineHealth", (float) this.sim.drivetrain.health);
		out.putFloat("Coolant", (float) this.sim.drivetrain.coolant);
		out.putFloat("FuelLeak", (float) this.sim.fuelLeak);
		out.putFloat("Fire", (float) this.sim.fire);
		out.putBoolean("Manual", this.sim.controls.manual);
		out.putBoolean("Assists", this.sim.controls.assists);
	}

	@Override
	protected void readAdditionalSaveData(ValueInput in) {
		this.setPaint(in.getIntOr("Paint", this.spec.paint));
		this.lights = Math.floorMod(in.getIntOr("Lights", 0), 3);
		this.burnt = in.getBooleanOr("Burnt", false);

		if (this.sim == null) {
			return;
		}

		SoftBody b = this.sim.body;
		in.getIntArray("Shape").filter(a -> a.length == b.n * 3).ifPresent(a -> {
			float[] shape = new float[a.length];

			for (int i = 0; i < a.length; i++) {
				shape[i] = Float.intBitsToFloat(a[i]);

				if (!Float.isFinite(shape[i])) {
					return;
				}
			}

			this.savedShape = shape;
			this.placed = false;
		});

		if (this.savedShape == null) {
			return;
		}

		in.getIntArray("Beams").filter(a -> a.length == b.rest.length).ifPresent(a -> {
			for (int i = 0; i < a.length; i++) {
				float v = Float.intBitsToFloat(a[i]);
				b.broken[i] = v <= 0;

				if (v > 0) {
					b.rest[i] = v;
				}
			}

			b.rehardenFromRest();
		});
		in.getIntArray("Wheels").filter(a -> a.length == 28).ifPresent(a -> {
			for (int i = 0; i < 4; i++) {
				Wheel w = this.sim.wheels[i];
				w.flat = (a[i * 7] & 64) != 0;
				w.detached = (a[i * 7] & 128) != 0;
				this.wasFlat[i] = w.flat;

				for (int k = 0; k < 6; k++) {
					w.linkBroken[k] = (a[i * 7] >> k & 1) != 0;
					w.linkRest[k] = Float.intBitsToFloat(a[i * 7 + 1 + k]);
				}
			}
		});
		this.sim.drivetrain.health = in.getFloatOr("EngineHealth", 1);
		this.sim.drivetrain.coolant = in.getFloatOr("Coolant", 1);
		this.sim.fuelLeak = in.getFloatOr("FuelLeak", 0);
		this.sim.fire = in.getFloatOr("Fire", 0);
		this.sim.controls.manual = in.getBooleanOr("Manual", false);
		this.sim.controls.assists = in.getBooleanOr("Assists", true);
	}

	/** Loaded cars within reach of a box. */
	public static List<CarEntity> near(Level level, AABB box) {
		return level.getEntitiesOfClass(CarEntity.class, box);
	}

	public BlockPos lightPos() {
		return BlockPos.containing(this.getX(), this.getY() + 0.5, this.getZ());
	}
}
