package dev.crumplezone.world;

import dev.crumplezone.Config;
import dev.crumplezone.Particles;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.item.CarItem;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.net.CarWire;
import dev.crumplezone.net.Payloads;
import dev.crumplezone.physics.IntList;
import dev.crumplezone.physics.Lattice;
import dev.crumplezone.physics.Pose;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Terrain;
import dev.crumplezone.physics.Wheel;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.vehicle.VehicleCatalog;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.DyeColor;
import net.minecraft.world.item.DyeItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/** A vehicle, or a piece that used to be part of one. */
public class CarEntity extends Entity {
	private static final int DATA_VERSION = 1;
	/** Tint of a repaint keeps some of the metallic depth of the original colours. */
	private static final int[] PAINTS = {0xE9ECEC, 0xD9661B, 0xA63A98, 0x3A8FC4, 0xE8B020, 0x5E9E1E, 0xD9789A, 0x3C4043, 0x8E918F, 0x127A85, 0x6A2A98, 0x24348C, 0x5E3A22, 0x3F5716, 0x9A1A1A, 0x121316};

	public String modelId = "";
	public VehicleCatalog.Model model;
	public int color;
	private final java.util.Map<Integer, Integer> met = new java.util.HashMap<>();

	// --- server only ---
	@Nullable
	public SoftBody body;
	public Terrain terrain;
	private Fragile[] fragile;
	private byte[] glass = new byte[0];
	private CarWire.Encoder wire;
	public final CarStatus status = new CarStatus();
	final List<CarEvent> events = new ArrayList<>();
	private final IntList snapped = new IntList();
	private boolean nodesChanged;
	private boolean resend;
	public boolean lights;
	public boolean hazards;
	public boolean horn;
	private float burnt;
	private int burning;
	private int age;
	int groundHash;
	double[] lastVelocity = new double[3];
	private Entity[] riders = new Entity[0];
	private boolean syncing;
	@Nullable
	private LivingEntity lastDriver;
	private long lastDriven = Long.MIN_VALUE;
	private int impactCooldown;
	/** For loose parts: the vehicle they came from. */
	@Nullable
	UUID origin;

	// --- client only ---
	@Nullable
	public CarView view;

	private final double[] pose = {0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1};
	private double[] bounds = {-1, 0, -1, 1, 1, 1};
	private Shell shell;
	private int shellTick = -1;

	public CarEntity(EntityType<? extends CarEntity> type, Level level) {
		super(type, level);
		noPhysics = true;
	}

	public static CarEntity create(Level level, String model, int color, double x, double y, double z, float yaw) {
		CarEntity e = new CarEntity(CrumpleZone.CAR, level);
		VehicleCatalog.Model m = VehicleCatalog.get(model);
		e.color = color < 0 ? m.spec().defaultColor : color;
		SoftBody b = new SoftBody(m.lattice(), m.spec());
		b.place(x, y, z, Math.toRadians(yaw));
		b.controls.release();
		e.adopt(m, b);
		e.sync();
		return e;
	}

	/** Takes ownership of a simulated body. */
	void adopt(VehicleCatalog.Model m, SoftBody b) {
		model = m;
		modelId = m.spec().id;
		body = b;
		terrain = new Terrain();
		fragile = Fragile.of(m.spec(), m.shape(), m.lattice());
		if (glass.length != fragile.length) {
			glass = new byte[fragile.length];
		}
		wire = new CarWire.Encoder(b);
		shell = new Shell(m.lattice());
		riders = new Entity[b.isDebris() ? 0 : m.spec().seats.length];
		status();
	}

	// ------------------------------------------------------------------------------------------------ basics

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
	}

	public boolean isDebris() {
		if (body != null) {
			return body.isDebris();
		}
		return riderCapacity() == 0;
	}

	/** Pose of the vehicle: 12 numbers, origin then left, up and forward axes. */
	public double[] pose() {
		return view != null ? view.pose() : pose;
	}

	public CarStatus info() {
		return view != null ? view.status() : status;
	}

	/** Transforms a point from the vehicle's frame into the world. */
	public Vec3 toWorld(double x, double y, double z) {
		double[] p = pose();
		return new Vec3(p[0] + p[3] * x + p[6] * y + p[9] * z, p[1] + p[4] * x + p[7] * y + p[10] * z, p[2] + p[5] * x + p[8] * y + p[11] * z);
	}

	public Vec3 toLocal(Vec3 w) {
		double[] p = pose();
		double x = w.x - p[0];
		double y = w.y - p[1];
		double z = w.z - p[2];
		return new Vec3(x * p[3] + y * p[4] + z * p[5], x * p[6] + y * p[7] + z * p[8], x * p[9] + y * p[10] + z * p[11]);
	}

	@Override
	public void tick() {
		CarIndex.add(this);
		if (level().isClientSide()) {
			if (view != null) {
				view.tick();
			}
			return;
		}
		if (body == null) {
			adopt(VehicleCatalog.get(modelId), place(VehicleCatalog.get(modelId)));
		}
		if (getY() < level().getMinY() - 64) {
			discard();
			return;
		}
		age++;
		int life = Config.get().debrisLifetime;
		if (isDebris() && life > 0 && age > life) {
			discard();
			return;
		}
		VehiclePhysics.of((ServerLevel) level()).enqueue(this);
	}

	private SoftBody place(VehicleCatalog.Model m) {
		if (color == 0) {
			color = m.spec().defaultColor;
		}
		SoftBody b = new SoftBody(m.lattice(), m.spec());
		b.place(getX(), getY(), getZ(), Math.toRadians(getYRot()));
		b.controls.release();
		return b;
	}

	public int age() {
		return age;
	}

	@Override
	public void remove(RemovalReason reason) {
		super.remove(reason);
		CarIndex.remove(this);
		if (view != null) {
			view.removed();
		}
	}

	@Override
	protected AABB makeBoundingBox(Vec3 p) {
		double[] b = bounds;
		if (b == null) {
			return super.makeBoundingBox(p);
		}
		return new AABB(p.x + b[0], p.y + b[1], p.z + b[2], p.x + b[3], p.y + b[4], p.z + b[5]);
	}

	/** Moves the entity to its pose. Bounds are absolute. */
	public void follow(double[] p, double x0, double y0, double z0, double x1, double y1, double z1) {
		bounds[0] = x0 - p[0];
		bounds[1] = y0 - p[1];
		bounds[2] = z0 - p[2];
		bounds[3] = x1 - p[0];
		bounds[4] = y1 - p[1];
		bounds[5] = z1 - p[2];
		syncing = true;
		setPos(p[0], p[1], p[2]);
		syncing = false;
		setYRot((float) Math.toDegrees(Math.atan2(-p[9], p[11])));
		setXRot((float) -Math.toDegrees(Math.asin(Mth.clamp(p[10], -1, 1))));
	}

	/** Server: copies the simulated state onto the entity. */
	void sync() {
		Pose.of(body, pose);
		body.updateBounds();
		follow(pose, body.minX, body.minY, body.minZ, body.maxX, body.maxY, body.maxZ);
		double[] v = body.velocity();
		setDeltaMovement(v[0] / 20, v[1] / 20, v[2] / 20);
	}

	@Override
	public void setPos(double x, double y, double z) {
		if (!syncing && body != null && (x != getX() || y != getY() || z != getZ())) {
			// Somebody teleported us: bring the metal along.
			double dx = x - getX();
			double dy = y - getY();
			double dz = z - getZ();
			for (int i = 0; i < body.n; i++) {
				body.px[i] += dx;
				body.py[i] += dy;
				body.pz[i] += dz;
			}
			body.wake();
			body.updateBounds();
			Pose.of(body, pose);
			resend = true;
		}
		super.setPos(x, y, z);
	}

	@Override
	public boolean isPickable() {
		return !isRemoved();
	}

	@Override
	public boolean shouldRenderAtSqrDistance(double d) {
		double r = 192 * getViewScale();
		return d < r * r;
	}

	@Override
	public ItemStack getPickResult() {
		return isDebris() || model == null && view == null ? ItemStack.EMPTY : CarItem.stack(modelId, color);
	}

	/** Up-to-date outline for collision and aiming. */
	public Shell shell() {
		if (view != null) {
			return view.shell();
		}
		if (body != null && shellTick != tickCount) {
			shellTick = tickCount;
			boolean[] on = new boolean[body.wheels.length];
			for (int i = 0; i < on.length; i++) {
				on[i] = body.wheels[i].present;
			}
			shell.update(body.px, body.py, body.pz, body.nodeOn, on, getBoundingBox());
		}
		return shell;
	}

	void staleShell() {
		shellTick = -1;
	}

	// ------------------------------------------------------------------------------------------------ riders

	private int riderCapacity() {
		return view != null ? view.status().seats.length : riders.length;
	}

	@Override
	protected boolean canAddPassenger(Entity e) {
		return !level().isClientSide() ? freeSeat() >= 0 : getPassengers().size() < Math.max(1, riderCapacity());
	}

	private int freeSeat() {
		for (int i = 0; i < riders.length; i++) {
			if (riders[i] == null) {
				return i;
			}
		}
		return -1;
	}

	@Override
	protected void addPassenger(Entity e) {
		super.addPassenger(e);
		if (!level().isClientSide()) {
			boolean seated = false;
			for (Entity r : riders) {
				seated |= r == e;
			}
			int s = freeSeat();
			if (!seated && s >= 0) {
				riders[s] = e;
			}
			if (body != null) {
				body.wake();
				if (riders.length > 0 && riders[0] == e) {
					takeWheel(e);
				}
			}
		}
	}

	private void takeWheel(Entity e) {
		if (e instanceof LivingEntity l) {
			lastDriver = l;
			body.controls.release();
			body.controls.occupied = true;
			body.controls.handbrake = false;
			if (!body.power.running && !body.power.dead) {
				body.power.start();
				if (body.power.running) {
					event(CarEvent.Kind.START, getX(), getY() + 0.6, getZ(), 1, 0);
				}
			}
		}
	}

	@Override
	protected void removePassenger(Entity e) {
		super.removePassenger(e);
		if (!level().isClientSide()) {
			for (int i = 0; i < riders.length; i++) {
				if (riders[i] == e) {
					riders[i] = null;
					if (i == 0 && body != null) {
						leaveWheel();
					}
				}
			}
			if (body != null) {
				body.wake();
			}
		}
	}

	private void leaveWheel() {
		body.controls.release();
		horn = false;
		if (body.power.running) {
			body.power.stop();
			event(CarEvent.Kind.STOP, getX(), getY() + 0.6, getZ(), 1, 0);
		}
	}

	public int seatOf(Entity e) {
		if (view != null) {
			int[] s = view.status().seats;
			for (int i = 0; i < s.length; i++) {
				if (s[i] == e.getId()) {
					return i;
				}
			}
			return Math.max(0, getPassengers().indexOf(e));
		}
		for (int i = 0; i < riders.length; i++) {
			if (riders[i] == e) {
				return i;
			}
		}
		return 0;
	}

	@Nullable
	public Entity driver() {
		if (view != null) {
			int[] s = view.status().seats;
			return s.length == 0 || s[0] == 0 ? null : level().getEntity(s[0]);
		}
		return riders.length > 0 ? riders[0] : null;
	}

	/** Whoever is to blame for what this vehicle does. */
	@Nullable
	public LivingEntity culprit() {
		if (driver() instanceof LivingEntity l) {
			return l;
		}
		return lastDriver != null && level().getGameTime() - lastDriven < 200 ? lastDriver : null;
	}

	public void nextSeat(Entity e) {
		int now = seatOf(e);
		for (int k = 1; k < riders.length; k++) {
			int s = (now + k) % riders.length;
			if (riders[s] == null) {
				riders[now] = null;
				riders[s] = e;
				if (now == 0) {
					leaveWheel();
				}
				if (s == 0) {
					takeWheel(e);
				}
				body.wake();
				return;
			}
		}
	}

	/** Hip point of a seat. */
	public Vec3 seat(int i) {
		double[][] s = VehicleCatalog.get(modelId).spec().seats;
		double[] p = s[Math.min(i, s.length - 1)];
		return toWorld(p[0], p[1], p[2]);
	}

	@Override
	protected void positionRider(Entity e, MoveFunction move) {
		Vec3 s = seat(seatOf(e));
		Vec3 a = e.getVehicleAttachmentPoint(this);
		move.accept(e, s.x - a.x, s.y - a.y, s.z - a.z);
	}

	@Override
	public Vec3 getDismountLocationForPassenger(LivingEntity e) {
		int i = 0;
		double[][] seats = VehicleCatalog.get(modelId).spec().seats;
		double best = Double.MAX_VALUE;
		Vec3 local = toLocal(e.position());
		for (int s = 0; s < seats.length; s++) {
			double d = Math.abs(seats[s][0] - local.x) + Math.abs(seats[s][2] - local.z);
			if (d < best) {
				best = d;
				i = s;
			}
		}
		double half = VehicleCatalog.get(modelId).spec().halfWidth + 0.55;
		double side = Math.signum(seats[i][0]) == 0 ? 1 : Math.signum(seats[i][0]);
		for (int attempt = 0; attempt < 2; attempt++) {
			for (double back = 0; back <= 1.5; back += 0.75) {
				Vec3 p = toWorld(side * half, 0, seats[i][2] - back);
				for (double up = 0.05; up < 2.2; up += 0.25) {
					AABB box = e.getDimensions(net.minecraft.world.entity.Pose.STANDING).makeBoundingBox(p.x, p.y + up, p.z);
					if (level().noBlockCollision(null, box)) {
						return new Vec3(p.x, p.y + up, p.z);
					}
				}
			}
			side = -side;
		}
		return new Vec3(getX(), getBoundingBox().maxY + 0.1, getZ());
	}

	// ------------------------------------------------------------------------------------------- interaction

	@Override
	public InteractionResult interactAt(Player player, Vec3 at, InteractionHand hand) {
		if (player.isSpectator() || player.getVehicle() == this) {
			return InteractionResult.PASS;
		}
		ItemStack held = player.getItemInHand(hand);
		if (held.getItem() instanceof CarTool || hand == InteractionHand.OFF_HAND && player.getMainHandItem().getItem() instanceof CarTool) {
			// The item does its own thing when used, and the empty hand must not open the door meanwhile.
			return InteractionResult.PASS;
		}
		if (level().isClientSide()) {
			return InteractionResult.SUCCESS;
		}
		if (body == null) {
			return InteractionResult.PASS;
		}
		Vec3 eye = player.getEyePosition();
		Shell.Hit hit = shell().clip(eye, eye.add(player.getViewVector(1).scale(6)), 0.03);
		Vec3 point = hit != null ? hit.point() : position().add(at);
		if (held.getItem() instanceof DyeItem dye && !isDebris()) {
			paint(dye.getDyeColor());
			held.consume(1, player);
			event(CarEvent.Kind.SPRAY, point.x, point.y, point.z, 1, color);
			return InteractionResult.SUCCESS_SERVER;
		}
		if (held.is(Items.WATER_BUCKET) && body.power.fire > 0) {
			body.power.fire = 0;
			burning = 0;
			event(CarEvent.Kind.SPLASH, point.x, point.y, point.z, 1, 0);
			return InteractionResult.SUCCESS_SERVER;
		}
		if (isDebris()) {
			return shove(player, point);
		}
		if (player.isSecondaryUseActive()) {
			int latch = latchNear(hit, point);
			if (latch >= 0) {
				toggleLatch(latch);
				return InteractionResult.SUCCESS_SERVER;
			}
			return shove(player, point);
		}
		if (freeSeat() < 0) {
			return InteractionResult.FAIL;
		}
		return player.startRiding(this) ? InteractionResult.SUCCESS_SERVER : InteractionResult.PASS;
	}

	/** Whether running into this creature is news, rather than the same collision going on. */
	boolean meets(LivingEntity e) {
		met.values().removeIf(t -> tickCount - t > 30);
		return met.put(e.getId(), (Integer) tickCount) == null;
	}

	private InteractionResult shove(Player player, Vec3 at) {
		Vec3 d = player.getViewVector(1);
		double m = Math.min(420, body.totalMass() * 2.5);
		body.impulse(at.x, at.y, at.z, d.x * m, Math.max(0, d.y) * m, d.z * m, 1.0);
		event(CarEvent.Kind.THUMP, at.x, at.y, at.z, 0.3f, 0);
		return InteractionResult.SUCCESS_SERVER;
	}

	public void paint(DyeColor c) {
		color = PAINTS[c.getId() % PAINTS.length];
		resend = true;
		body.wake();
	}

	/** Which openable panel a player is pointing at. */
	private int latchNear(Shell.@Nullable Hit hit, Vec3 at) {
		List<Lattice.Latch> all = model.lattice().latches;
		if (hit != null) {
			for (int i = 0; i < all.size(); i++) {
				if (all.get(i).part() == hit.part()) {
					return i;
				}
			}
		}
		Vec3 p = toLocal(at);
		int best = -1;
		double bd = 1.3;
		for (int i = 0; i < all.size(); i++) {
			double[] h = all.get(i).handle();
			double d = Math.sqrt(Mth.square(h[0] - p.x) + Mth.square(h[1] - p.y) + Mth.square(h[2] - p.z));
			if (d < bd) {
				bd = d;
				best = i;
			}
		}
		return best;
	}

	public void toggleLatch(int i) {
		Lattice.Latch l = model.lattice().latches.get(i);
		Lattice.Part part = model.lattice().parts.get(l.part());
		if (!body.nodeOn[part.first()]) {
			return;
		}
		boolean open = body.latch[i] == 0;
		double[] d = l.openDir();
		double s = open ? 1 : -1;
		body.latch[i] = (byte) (open ? 1 : 2);
		double[] p = pose;
		for (int n = part.first(); n < part.first() + part.count(); n++) {
			if (!body.nodeOn[n]) {
				continue;
			}
			// Nodes near the handle swing, nodes near the hinge stay.
			double[] h = l.handle();
			double r = Math.sqrt(Mth.square(h[0] - model.lattice().x[n]) + Mth.square(h[1] - model.lattice().y[n]) + Mth.square(h[2] - model.lattice().z[n]));
			double k = s * 2.6 * Math.max(0, 1 - r / 1.2);
			body.vx[n] += (p[3] * d[0] + p[6] * d[1] + p[9] * d[2]) * k;
			body.vy[n] += (p[4] * d[0] + p[7] * d[1] + p[10] * d[2]) * k;
			body.vz[n] += (p[5] * d[0] + p[8] * d[1] + p[11] * d[2]) * k;
		}
		body.wake();
		Vec3 at = toWorld(l.handle()[0], l.handle()[1], l.handle()[2]);
		event(CarEvent.Kind.LATCH, at.x, at.y, at.z, 1, i * 2 + (open ? 1 : 0));
	}

	public void drive(Payloads.Drive d) {
		if (body == null) {
			return;
		}
		body.controls.throttle = d.throttle();
		body.controls.brake = d.brake();
		body.controls.steer = d.steer();
		body.controls.handbrake = d.handbrake();
		horn = d.horn();
		body.wake();
	}

	public void action(ServerPlayer player, Payloads.Action.Kind kind) {
		if (body == null) {
			return;
		}
		boolean drives = driver() == player;
		body.wake();
		if (kind == Payloads.Action.Kind.SEAT) {
			nextSeat(player);
			return;
		}
		if (!drives) {
			return;
		}
		switch (kind) {
			case ENGINE -> {
				if (body.power.running) {
					body.power.stop();
					event(CarEvent.Kind.STOP, getX(), getY() + 0.6, getZ(), 1, 0);
				} else {
					body.power.start();
					event(CarEvent.Kind.START, getX(), getY() + 0.6, getZ(), body.power.running ? 1 : 0, 0);
				}
			}
			case LIGHTS -> lights = !lights;
			case HAZARDS -> hazards = !hazards;
			case SHIFT_UP -> {
				body.controls.manual = true;
				body.controls.shiftRequest = 1;
			}
			case SHIFT_DOWN -> {
				body.controls.manual = true;
				body.controls.shiftRequest = -1;
			}
			case GEARBOX -> body.controls.manual = !body.controls.manual;
			case ASSISTS -> body.controls.assists = !body.controls.assists;
			case RECOVER -> recover();
			default -> {
			}
		}
	}

	/** Puts the car back on its wheels without fixing anything. */
	public void recover() {
		double yaw = Math.atan2(-pose[9], pose[11]);
		double c = Math.cos(yaw);
		double s = Math.sin(yaw);
		double low = 0;
		double[] lx = new double[body.n];
		double[] ly = new double[body.n];
		double[] lz = new double[body.n];
		for (int i : body.active) {
			double x = body.px[i] - pose[0];
			double y = body.py[i] - pose[1];
			double z = body.pz[i] - pose[2];
			lx[i] = x * pose[3] + y * pose[4] + z * pose[5];
			ly[i] = x * pose[6] + y * pose[7] + z * pose[8];
			lz[i] = x * pose[9] + y * pose[10] + z * pose[11];
			low = Math.min(low, ly[i]);
		}
		double base = Math.max(body.minY, pose[1] - 1.0) - low + 0.35;
		for (int i : body.active) {
			body.px[i] = pose[0] + lx[i] * c - lz[i] * s;
			body.py[i] = base + ly[i];
			body.pz[i] = pose[2] + lx[i] * s + lz[i] * c;
			body.vx[i] = body.vy[i] = body.vz[i] = 0;
		}
		body.addVelocity(0, 0, 0);
		clearOfBlocks();
	}

	/**
	 * Moves the car the shortest way out of any blocks it sits in. A repaired car is longer than its wreck was, so its
	 * nose is often inside the wall it hit: backing off is better than climbing the wall.
	 */
	private void clearOfBlocks() {
		double[] p = pose();
		double fx = p[9];
		double fz = p[11];
		double len = Math.max(1e-6, Math.hypot(fx, fz));
		fx /= len;
		fz /= len;
		double[] best = null;
		// Cost in quarter blocks; going up counts double.
		search:
		for (int cost = 0; cost <= 40; cost++) {
			for (int up = 0; up * 2 <= cost; up++) {
				int out = cost - up * 2;
				if (out > 14) {
					continue;
				}
				for (int k = 0; k < (out == 0 ? 1 : 8); k++) {
					double turn = Math.PI + k * Math.PI / 4;
					double dx = (fx * Math.cos(turn) - fz * Math.sin(turn)) * out * 0.25;
					double dz = (fz * Math.cos(turn) + fx * Math.sin(turn)) * out * 0.25;
					if (!stuck(dx, up * 0.25, dz)) {
						best = new double[] {dx, up * 0.25, dz};
						break search;
					}
				}
			}
		}
		if (best != null) {
			for (int i : body.active) {
				body.px[i] += best[0];
				body.py[i] += best[1];
				body.pz[i] += best[2];
			}
		}
		body.updateBounds();
		sync();
	}

	/** Whether any part of the car would be inside a solid block if it were moved by this much. */
	private boolean stuck(double dx, double dy, double dz) {
		BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
		for (int i : body.active) {
			at.set(body.px[i] + dx, body.py[i] + dy, body.pz[i] + dz);
			if (level().getBlockState(at).isCollisionShapeFullBlock(level(), at)) {
				return true;
			}
		}
		return false;
	}

	/** Makes the vehicle good as new, taking its lost parts back from wherever they ended up. */
	public void repair() {
		if (isDebris()) {
			return;
		}
		body.repair(0.12);
		body.controls.release();
		body.controls.occupied = driver() != null;
		body.controls.handbrake = driver() == null;
		Arrays.fill(glass, Fragile.INTACT);
		burnt = 0;
		burning = 0;
		clearOfBlocks();
		wire.baseline();
		resend = true;
		event(CarEvent.Kind.REPAIR, getX(), getY() + 1, getZ(), 1, 0);
		VehiclePhysics.of((ServerLevel) level()).discardPartsOf(this);
	}

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		if (body == null || isRemoved()) {
			return false;
		}
		if (source.is(DamageTypeTags.BYPASSES_INVULNERABILITY)) {
			discard();
			return true;
		}
		Vec3 from = source.getSourcePosition();
		if (source.is(DamageTypeTags.IS_EXPLOSION)) {
			if (from != null) {
				double power = Math.min(60, amount);
				body.blast(from.x, from.y, from.z, 3.5 + power * 0.12, 6 + power * 0.62);
				event(CarEvent.Kind.IMPACT, from.x, from.y, from.z, amount, 0);
			}
			return true;
		}
		if (source.is(DamageTypeTags.IS_FIRE)) {
			if (body.power.fuelLeak > 0.05) {
				body.power.fire = Math.max(body.power.fire, 0.1);
			}
			return false;
		}
		Entity direct = source.getDirectEntity();
		if (direct instanceof Player p) {
			Vec3 eye = p.getEyePosition();
			Vec3 dir = p.getViewVector(1);
			Shell.Hit hit = shell().clip(eye, eye.add(dir.scale(6)), 0.05);
			if (hit == null) {
				return false;
			}
			strike(hit, dir, Math.min(1500, 25 + amount * 55), 0.45);
			return true;
		}
		if (direct != null) {
			Vec3 v = direct.getDeltaMovement();
			Vec3 at = direct.position();
			Vec3 dir = v.lengthSqr() > 1e-4 ? v.normalize() : position().subtract(at).normalize();
			Shell.Hit hit = shell().clip(at.subtract(dir.scale(2)), at.add(dir.scale(3)), 0.05);
			if (hit != null) {
				strike(hit, dir, Math.min(2500, 30 + amount * 45), 0.35);
				return true;
			}
		}
		return false;
	}

	/** A blow at one point: dents metal, bursts tyres, breaks glass. */
	private void strike(Shell.Hit hit, Vec3 dir, double newtonSeconds, double radius) {
		Vec3 p = hit.point();
		if (hit.wheel() >= 0) {
			if (newtonSeconds > 140) {
				body.wheels[hit.wheel()].burst();
				event(CarEvent.Kind.BURST, p.x, p.y, p.z, 1, hit.wheel());
			}
		} else {
			body.impulse(p.x, p.y, p.z, dir.x * newtonSeconds, dir.y * newtonSeconds, dir.z * newtonSeconds, radius);
			for (int i = 0; i < fragile.length; i++) {
				double[] at = fragile[i].position(body);
				double reach = fragile[i].lamp ? 0.4 : 0.75;
				if (glass[i] != Fragile.SHATTERED && fragile[i].on(body) && p.distanceToSqr(at[0], at[1], at[2]) < reach * reach && newtonSeconds > 90) {
					glass(i, (byte) (glass[i] + (newtonSeconds > 300 ? 2 : 1)), at);
				}
			}
		}
		body.wake();
		event(CarEvent.Kind.THUMP, p.x, p.y, p.z, (float) Math.min(1, newtonSeconds / 600), 0);
	}

	private void glass(int i, byte state, double[] at) {
		state = (byte) Math.min(Fragile.SHATTERED, state);
		if (state > glass[i]) {
			glass[i] = state;
			event(CarEvent.Kind.GLASS, at[0], at[1], at[2], 1, i * 4 + state);
		}
	}

	@Override
	public void push(double x, double y, double z) {
		// Explosions are handled as damage; nothing else gets to shove a car around.
	}

	@Override
	public void push(Entity e) {
	}

	@Override
	public boolean isAttackable() {
		return true;
	}

	// ------------------------------------------------------------------------------------------ simulation

	void event(CarEvent.Kind kind, double x, double y, double z, float strength, int arg) {
		if (events.size() < 40) {
			events.add(new CarEvent(kind, x, y, z, strength, arg));
		}
	}

	CarWire.Encoder wire() {
		return wire;
	}

	/** True when this vehicle is allowed to break what it hits. */
	boolean mayBreakBlocks() {
		if (!Config.get().breakBlocks) {
			return false;
		}
		if (culprit() instanceof Player p) {
			return p.mayBuild();
		}
		return ((ServerLevel) level()).getGameRules().get(net.minecraft.world.level.gamerules.GameRules.MOB_GRIEFING);
	}

	/** Runs on the server thread before the solver. */
	void beforeStep() {
		if (body.controls.occupied) {
			lastDriven = level().getGameTime();
			if (riders.length > 0 && riders[0] == null) {
				leaveWheel();
			}
		}
		double[] v = body.velocity();
		lastVelocity = v;
		wire.begin();
	}

	/** Runs on the server thread after the solver. */
	void afterStep(ServerLevel level) {
		if (!body.endTick()) {
			CrumpleZone.LOGGER.debug("Vehicle {} had to be calmed down", getId());
		}
		for (int i = 0; i < body.newlyBroken.size; i++) {
			snapped.add(body.newlyBroken.get(i));
		}
		body.power.shock(body.peakG);
		sync();
		staleShell();
		sounds();
		glazing();
		systems(level);
		hurtOccupants(level);
	}

	private void sounds() {
		if (impactCooldown > 0) {
			impactCooldown--;
		}
		float kj = (float) (body.impactEnergy / 1000);
		if (kj > 0.25f && (impactCooldown == 0 || kj > 8)) {
			event(CarEvent.Kind.IMPACT, body.impactX, body.impactY, body.impactZ, kj, body.carImpactEnergy > body.impactEnergy * 0.5 ? 1 : 0);
			impactCooldown = 3;
		}
		double scrape = body.scrape / 0.05 / 1000;
		if (scrape > 0.6) {
			event(CarEvent.Kind.SCRAPE, body.scrapeX, body.scrapeY, body.scrapeZ, (float) scrape, 0);
		}
		for (Wheel w : body.wheels) {
			if (w.present && w.justBurst) {
				int h = w.mount.hub;
				event(CarEvent.Kind.BURST, body.px[h], body.py[h], body.pz[h], 1, w.index);
			}
		}
		if (body.power.backfire) {
			Vec3 at = toWorld(0, 0.3, model.spec().zRear);
			event(CarEvent.Kind.BACKFIRE, at.x, at.y, at.z, 1, 0);
		}
	}

	private void glazing() {
		if (body.newlyBroken.size == 0 && body.plasticWork < 1 && body.impactPeak < 5) {
			return;
		}
		for (int i = 0; i < fragile.length; i++) {
			if (glass[i] == Fragile.SHATTERED || !fragile[i].on(body)) {
				continue;
			}
			double d = fragile[i].distortion(body);
			double crack = fragile[i].lamp ? 0.05 : 0.035;
			double gone = fragile[i].lamp ? 0.11 : 0.085;
			if (d > crack) {
				byte s = d > gone ? Fragile.SHATTERED : Fragile.CRACKED;
				if (s > glass[i]) {
					glass(i, s, fragile[i].position(body));
				}
			}
		}
	}

	private void systems(ServerLevel level) {
		if (isDebris()) {
			return;
		}
		boolean lava = false;
		for (int i : body.lattice.engineNodes) {
			int idx = terrain.index(Mth.floor(body.px[i]), Mth.floor(body.py[i]), Mth.floor(body.pz[i]));
			lava |= idx >= 0 && terrain.fluid[idx] == 2;
		}
		if (lava) {
			body.power.fire = Math.max(body.power.fire, 0.4);
			body.power.fuelLeak = 1;
		}
		double leak = body.power.fuelLeak;
		if (leak > 0.3 && body.power.fire == 0 && body.impactPeak > 1500 && random.nextFloat() < leak * 0.10) {
			body.power.fire = 0.05;
		}
		if (leak > 0.15 && body.power.fire == 0 && body.scrape > 400 && random.nextFloat() < 0.02) {
			body.power.fire = 0.05;
		}
		if (body.power.temperature > 150 && body.power.fire == 0 && random.nextInt(400) == 0) {
			body.power.fire = 0.05;
		}
		if (body.power.fire > 0) {
			burning++;
			body.wake();
			if (body.flood > 0.35 || level.isRainingAt(blockPosition().above(2)) && random.nextInt(260) == 0) {
				body.power.fire = 0;
				burning = 0;
			} else {
				body.power.fire = Math.min(1, body.power.fire + 0.0022 + 0.003 * leak);
				burnt = Math.min(1, burnt + 0.0012f * (float) body.power.fire);
				body.power.engineHealth = Math.max(0, body.power.engineHealth - 0.002);
				if (burning % 20 == 0) {
					for (Entity r : List.copyOf(getPassengers())) {
						if (body.power.fire > 0.35) {
							r.igniteForSeconds(3);
						}
					}
				}
				if (Config.get().explosions && body.power.fire >= 1 && burning > 260 && random.nextInt(90) == 0) {
					explode(level);
				}
			}
		}
	}

	public void explode(ServerLevel level) {
		Vec3 at = toWorld(0, 0.5, model.spec().rearAxle * 0.6);
		burnt = 1;
		burning = 0;
		body.power.fire = 0;
		body.power.fuelLeak = 0;
		body.power.engineHealth = 0;
		body.power.dead = true;
		body.power.running = false;
		for (int i = 0; i < glass.length; i++) {
			if (glass[i] != Fragile.SHATTERED && fragile[i].on(body)) {
				glass(i, Fragile.SHATTERED, fragile[i].position(body));
			}
		}
		body.blast(at.x, at.y - 0.6, at.z, 5.5, 26);
		event(CarEvent.Kind.EXPLODE, at.x, at.y, at.z, 1, 0);
		for (Entity r : List.copyOf(getPassengers())) {
			r.hurtServer(level, level.damageSources().explosion(this, culprit()), 18);
		}
		level.explode(this, null, null, at.x, at.y, at.z, 2.2f, false, mayBreakBlocks() ? Level.ExplosionInteraction.MOB : Level.ExplosionInteraction.NONE, Particles.PUFF, Particles.PUFF, net.minecraft.util.random.WeightedList.of(),
				net.minecraft.sounds.SoundEvents.GENERIC_EXPLODE);
	}

	private void hurtOccupants(ServerLevel level) {
		if (riders.length == 0) {
			return;
		}
		double[] v = body.velocity();
		double jolt = Math.sqrt(Mth.square(v[0] - lastVelocity[0]) + Mth.square(v[1] - lastVelocity[1]) + Mth.square(v[2] - lastVelocity[2]));
		double k = Config.get().occupantDamage;
		if (jolt > 4.2 && k > 0) {
			float damage = (float) ((jolt - 4.2) * 1.15 * k);
			for (Entity r : List.copyOf(getPassengers())) {
				r.invulnerableTime = 0;
				r.hurtServer(level, CrumpleZone.damage(level, CrumpleZone.CRASH, this, lastAttacker(r)), damage);
			}
		}
		if (body.flood > 0.6) {
			for (Entity r : getPassengers()) {
				if (r instanceof LivingEntity l && tickCount % 20 == 0) {
					l.setAirSupply(Math.max(-20, l.getAirSupply() - 20));
				}
			}
		}
	}

	@Nullable
	private Entity lastAttacker(Entity victim) {
		LivingEntity c = culprit();
		return c == victim ? null : c;
	}

	/** Refreshes the packet header from the simulation. */
	CarStatus status() {
		CarStatus s = status;
		var p = body.power;
		s.running = p.running;
		s.dead = p.dead;
		s.lights = lights;
		s.hazards = hazards;
		s.horn = horn;
		s.handbrake = body.controls.handbrake;
		s.manual = body.controls.manual;
		s.assists = body.controls.assists;
		s.occupied = body.controls.occupied;
		s.braking = body.controls.occupied && (p.gear >= 0 ? body.controls.brake : body.controls.throttle) > 0.05;
		s.asleep = body.asleep;
		s.gear = p.gear;
		s.rpm = (float) p.rpm();
		s.load = (float) p.load;
		s.steer = (float) p.steer;
		s.steerAngle = (float) p.steerAngle;
		s.temperature = (float) p.temperature;
		s.coolant = (float) p.coolant;
		s.health = (float) p.engineHealth;
		s.fuelLeak = (float) p.fuelLeak;
		s.fire = (float) p.fire;
		s.flood = (float) body.flood;
		s.burnt = burnt;
		s.g = (float) body.peakG;
		s.pace = level() instanceof ServerLevel l ? (float) VehiclePhysics.of(l).timeScale() : 1;
		s.latches = body.latch;
		s.glass = glass;
		if (s.seats.length != riders.length) {
			s.seats = new int[riders.length];
		}
		for (int i = 0; i < riders.length; i++) {
			s.seats[i] = riders[i] == null ? 0 : riders[i].getId();
		}
		for (int i = 0; i < body.wheels.length; i++) {
			Wheel w = body.wheels[i];
			s.wheelFlags[i] = (byte) ((w.present ? CarStatus.PRESENT : 0) | (w.detached ? CarStatus.DETACHED : 0) | (w.flat ? CarStatus.FLAT : 0) | (w.grounded ? CarStatus.GROUNDED : 0));
			s.slide[i] = (float) w.slideMax;
			s.press[i] = (float) w.load;
			s.surface[i] = (byte) BlockPhysics.surfaceIndex(w.surface);
		}
		return s;
	}

	/** Sends this tick to everyone who can see us. */
	void broadcast(int tick) {
		status();
		if (resend) {
			resend = false;
			byte[] full = wire.full(modelId, color, status);
			for (ServerPlayer p : PlayerLookup.tracking(this)) {
				ServerPlayNetworking.send(p, new Payloads.CarData(getId(), tick - 1, true, full));
			}
			nodesChanged = false;
		}
		byte[] data = wire.tick(status, events, snapped.a, snapped.size, nodesChanged);
		events.clear();
		snapped.clear();
		nodesChanged = false;
		for (ServerPlayer p : PlayerLookup.tracking(this)) {
			ServerPlayNetworking.send(p, new Payloads.CarData(getId(), tick, false, data));
		}
	}

	void nodesChanged() {
		nodesChanged = true;
	}

	void resend() {
		resend = true;
	}

	@Override
	public void startSeenByPlayer(ServerPlayer player) {
		super.startSeenByPlayer(player);
		if (body != null) {
			int tick = VehiclePhysics.of((ServerLevel) level()).now();
			ServerPlayNetworking.send(player, new Payloads.CarData(getId(), tick, true, wire.full(modelId, color, status())));
		}
	}

	/** Creates an entity for a piece that broke off. */
	CarEntity breakOff(SoftBody piece) {
		CarEntity e = new CarEntity(CrumpleZone.CAR, level());
		e.color = color;
		e.glass = glass.clone();
		e.burnt = burnt;
		e.lastDriver = lastDriver;
		e.lastDriven = lastDriven;
		e.origin = isDebris() ? origin : getUUID();
		e.adopt(model, piece);
		e.sync();
		return e;
	}

	// ----------------------------------------------------------------------------------------------- saving

	private static int[] floats(double[] a, double offset) {
		int[] out = new int[a.length];
		for (int i = 0; i < a.length; i++) {
			out[i] = Float.floatToRawIntBits((float) (a[i] - offset));
		}
		return out;
	}

	private static int[] flags(boolean[] a) {
		int[] out = new int[(a.length + 31) / 32];
		for (int i = 0; i < a.length; i++) {
			if (a[i]) {
				out[i >> 5] |= 1 << (i & 31);
			}
		}
		return out;
	}

	private static void flags(int[] in, boolean[] a) {
		for (int i = 0; i < a.length && i >> 5 < in.length; i++) {
			a[i] = (in[i >> 5] >> (i & 31) & 1) != 0;
		}
	}

	private static boolean floats(ValueInput in, String key, double[] a, double offset) {
		int[] v = in.getIntArray(key).orElse(null);
		if (v == null || v.length != a.length) {
			return false;
		}
		for (int i = 0; i < a.length; i++) {
			float f = Float.intBitsToFloat(v[i]);
			if (!Float.isFinite(f)) {
				return false;
			}
			a[i] = f + offset;
		}
		return true;
	}

	@Override
	protected void addAdditionalSaveData(ValueOutput out) {
		out.putString("model", modelId);
		out.putInt("color", color);
		if (body == null) {
			return;
		}
		out.putInt("version", DATA_VERSION);
		out.putIntArray("x", floats(body.px, getX()));
		out.putIntArray("y", floats(body.py, getY()));
		out.putIntArray("z", floats(body.pz, getZ()));
		out.putIntArray("rest", floats(body.rest, 0));
		out.putIntArray("broken", flags(body.broken));
		out.putIntArray("nodes", flags(body.nodeOn));
		out.putIntArray("panels", flags(body.triOn));
		int[] wheels = new int[body.wheels.length * 5];
		for (int i = 0; i < body.wheels.length; i++) {
			Wheel w = body.wheels[i];
			wheels[i * 5] = (w.detached ? 1 : 0) | (w.flat ? 2 : 0);
			wheels[i * 5 + 1] = Float.floatToRawIntBits((float) w.toe);
			wheels[i * 5 + 2] = Float.floatToRawIntBits((float) w.ax);
			wheels[i * 5 + 3] = Float.floatToRawIntBits((float) w.ay);
			wheels[i * 5 + 4] = Float.floatToRawIntBits((float) w.az);
		}
		out.putIntArray("wheels", wheels);
		int[] g = new int[glass.length];
		for (int i = 0; i < g.length; i++) {
			g[i] = glass[i];
		}
		out.putIntArray("glass", g);
		int[] l = new int[body.latch.length];
		for (int i = 0; i < l.length; i++) {
			l[i] = body.latch[i];
		}
		out.putIntArray("latches", l);
		out.putFloat("engine", (float) body.power.engineHealth);
		out.putFloat("coolant", (float) body.power.coolant);
		out.putFloat("temperature", (float) body.power.temperature);
		out.putFloat("leak", (float) body.power.fuelLeak);
		out.putFloat("fire", (float) body.power.fire);
		out.putFloat("burnt", burnt);
		out.putBoolean("dead", body.power.dead);
		out.putBoolean("lights", lights);
		out.putInt("age", age);
		out.storeNullable("origin", UUIDUtil.CODEC, origin);
	}

	@Override
	protected void readAdditionalSaveData(ValueInput in) {
		String id = in.getStringOr("model", "");
		if (!VehicleCatalog.has(id)) {
			id = VehicleCatalog.all().iterator().next().spec().id;
		}
		modelId = id;
		VehicleCatalog.Model m = VehicleCatalog.get(id);
		color = in.getIntOr("color", m.spec().defaultColor);
		SoftBody b = new SoftBody(m.lattice(), m.spec());
		b.controls.release();
		boolean ok = in.getIntOr("version", 0) == DATA_VERSION && floats(in, "x", b.px, getX()) && floats(in, "y", b.py, getY()) && floats(in, "z", b.pz, getZ())
				&& floats(in, "rest", b.rest, 0);
		if (ok) {
			in.getIntArray("broken").ifPresent(a -> flags(a, b.broken));
			in.getIntArray("nodes").ifPresent(a -> flags(a, b.nodeOn));
			in.getIntArray("panels").ifPresent(a -> flags(a, b.triOn));
			in.getIntArray("wheels").ifPresent(a -> {
				for (int i = 0; i < b.wheels.length && a.length >= (i + 1) * 5; i++) {
					Wheel w = b.wheels[i];
					w.detached = (a[i * 5] & 1) != 0;
					w.flat = (a[i * 5] & 2) != 0;
					w.toe = Float.intBitsToFloat(a[i * 5 + 1]);
					w.ax = Float.intBitsToFloat(a[i * 5 + 2]);
					w.ay = Float.intBitsToFloat(a[i * 5 + 3]);
					w.az = Float.intBitsToFloat(a[i * 5 + 4]);
				}
			});
			in.getIntArray("latches").ifPresent(a -> {
				for (int i = 0; i < Math.min(a.length, b.latch.length); i++) {
					b.latch[i] = (byte) a[i];
				}
			});
			b.power.engineHealth = in.getFloatOr("engine", 1);
			b.power.coolant = in.getFloatOr("coolant", 1);
			b.power.temperature = in.getFloatOr("temperature", 70);
			b.power.fuelLeak = in.getFloatOr("leak", 0);
			b.power.fire = in.getFloatOr("fire", 0);
			b.power.dead = in.getBooleanOr("dead", false);
			burnt = in.getFloatOr("burnt", 0);
			lights = in.getBooleanOr("lights", false);
			age = in.getIntOr("age", 0);
			origin = in.read("origin", UUIDUtil.CODEC).orElse(null);
			b.refresh();
			if (b.active.length == 0) {
				b.repair(0);
			}
			b.settled();
		} else {
			b.place(getX(), getY(), getZ(), Math.toRadians(getYRot()));
		}
		adopt(m, b);
		in.getIntArray("glass").ifPresent(a -> {
			for (int i = 0; i < Math.min(a.length, glass.length); i++) {
				glass[i] = (byte) Mth.clamp(a[i], 0, 2);
			}
		});
		sync();
	}
}
