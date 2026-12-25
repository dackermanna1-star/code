package dev.crumplezone.client;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.car.Part;
import dev.crumplezone.car.WheelMount;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.mesh.CarMeshes;
import dev.crumplezone.mesh.CarSkin;
import dev.crumplezone.mesh.Mat;
import dev.crumplezone.mesh.Mesh;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarFrame;
import dev.crumplezone.net.CarStatePayload;
import dev.crumplezone.net.CarStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** What the client knows about one car: the shapes it has been sent, and the one it is showing. */
public final class ClientCar {
	private static final int SLOTS = 40;

	public final CarEntity entity;
	public final CarModel model;
	public final CarMeshes meshes;
	public final CarSkin.Pose pose;

	private final double[] times = new double[SLOTS];
	private final CarFrame[] frames = new CarFrame[SLOTS];
	/** Frames that must not be blended with the one before. */
	private final boolean[] cut = new boolean[SLOTS];
	private int newest;
	private int count;

	public CarStatus status = new CarStatus();
	private CarStatus before = this.status;
	private double statusTime;
	private double beforeTime;
	public float timeScale = 1;

	/** The shape on screen this frame. */
	@Nullable
	public CarFrame shown;
	private CarFrame blend;
	private double lastShown;
	private boolean posed;
	private CarFrame posedFrame;
	/** Dials as shown, blended between ticks. */
	public float rpm, steer, speed, throttle, brake;
	/** How far each wheel has turned, in radians. */
	public final double[] spin = new double[4];
	/** Wheel centres relative to the frame, and axles pointing to the car's left. */
	public final float[][] hub = new float[4][3];
	public final float[][] axle = new float[4][3];

	/** Panes of glass, each a group of quads: how cracked they are, and whether they are gone. */
	public final int[] pane;
	public final float[] cracks;
	public final boolean[] shattered;
	private final int[] paneTag;
	private boolean firstLook = true;

	/** Heading at the last two client ticks, for carrying riders' views round. */
	float heading, headingBefore;
	int age;
	/** The local player, once they have been turned to face the windscreen; null when they are not aboard. */
	net.minecraft.world.entity.Entity greeted;
	final CarSounds sounds;
	final CarLamps lamps;
	/** Water, dust and smoke emission that has built up but not yet been let out. */
	final float[] emission = new float[16];
	/** Tyre marks being laid: where each wheel last touched, how dark, and the edges of the last stretch. */
	final Vec3[] lastContact = new Vec3[4];
	final float[] lastMark = new float[4];
	final float[][] lastEdge = new float[4][];
	final Vec3[] lastEdgeAt = new Vec3[4];
	final boolean[] wasWet = new boolean[4];
	float lastThrottle;
	int pops;
	/** Seconds of drawing time since the last frame, already slowed down by slow motion. */
	float frameTime;

	private ClientCar(CarEntity entity) {
		this.entity = entity;
		this.model = entity.model();
		this.meshes = CarMeshes.of(entity.spec);
		this.pose = this.meshes.body.new Pose();
		this.sounds = new CarSounds(this);
		this.lamps = new CarLamps(this);
		Mesh m = this.meshes.body.mesh;
		this.pane = new int[m.quadCount];
		int[] index = new int[Part.VALUES.length * 16];
		int panes = 0;

		for (int q = 0; q < m.quadCount; q++) {
			this.pane[q] = -1;

			if (m.material[q] == Mat.GLASS.ordinal()) {
				int key = (m.part[q] * 8 + (m.tag[q] & 7)) * 2 + (m.tag[q] == CarMeshes.SIDE_GLASS && m.x[m.quads[q * 4]] < 0 ? 1 : 0);

				if (index[key] == 0) {
					index[key] = ++panes;
				}

				this.pane[q] = index[key] - 1;
			}
		}

		this.cracks = new float[panes];
		this.shattered = new boolean[panes];
		this.paneTag = new int[panes];

		for (int q = 0; q < m.quadCount; q++) {
			if (this.pane[q] >= 0) {
				this.paneTag[this.pane[q]] = m.tag[q];
			}
		}
	}

	@Nullable
	public static ClientCar of(CarEntity entity) {
		if (entity.client == null) {
			if (!entity.level().isClientSide()) {
				return null;
			}

			entity.client = new ClientCar(entity);
		}

		return (ClientCar) entity.client;
	}

	// ---- Receiving ----------------------------------------------------------------------------------------------

	void receive(CarStatePayload p) {
		RenderClock.heard(p.tick());
		int n = p.frames().length;

		if (p.jump() && this.count > 0) {
			this.pose.reset();
		}

		if (this.count > 0 && !p.jump() && this.times[this.newest] < p.tick() - 1.5) {
			// It has been standing still; it only started to move just now.
			this.push(p.tick() - 1, this.frames[this.newest], false);
		}

		for (int i = 0; i < n; i++) {
			this.push(p.tick() - 1 + (i + 1.0) / n, p.frames()[i], i == 0 && p.jump());
		}

		this.before = this.count == n ? p.status() : this.status;
		this.beforeTime = this.statusTime;
		this.status = p.status();
		this.statusTime = p.tick();
		this.timeScale = p.timeScale();

		if (this.entity.frame == null) {
			this.entity.follow(p.frames()[n - 1]);
			this.entity.setOldPosAndRot();
			this.heading = this.headingBefore = this.entity.getYRot();
		}

		for (CarEvent e : p.events()) {
			this.sounds.hear(e);
			Effects.show(this, e);

			if (e.kind() == CarEvent.Kind.IMPACT && Minecraft.getInstance().player != null && Minecraft.getInstance().player.getVehicle() == this.entity) {
				CarCamera.shake((e.strength() - 400) / 9000);
			}
		}
	}

	private void push(double time, CarFrame frame, boolean cut) {
		this.newest = this.count == 0 ? 0 : (this.newest + 1) % SLOTS;
		this.count = Math.min(SLOTS, this.count + 1);
		this.times[this.newest] = time;
		this.frames[this.newest] = frame;
		this.cut[this.newest] = cut;
	}

	/** The shape at a moment; blends into {@code out}, or returns a received frame untouched. */
	@Nullable
	private CarFrame at(double time, @Nullable CarFrame out) {
		if (this.count == 0) {
			return null;
		}

		int next = this.newest;

		if (time >= this.times[next]) {
			return this.frames[next];
		}

		for (int i = 1; i < this.count; i++) {
			int k = Math.floorMod(this.newest - i, SLOTS);

			if (this.times[k] <= time) {
				if (this.cut[next] || this.frames[k] == this.frames[next]) {
					return this.frames[k];
				}

				return CarFrame.lerp(this.frames[k], this.frames[next], (time - this.times[k]) / (this.times[next] - this.times[k]), out);
			}

			next = k;
		}

		return this.frames[next];
	}

	// ---- Every tick ---------------------------------------------------------------------------------------------

	void tick() {
		this.age++;
		this.headingBefore = this.heading;
		CarFrame f = this.at(RenderClock.shown(), null);

		if (f != null && f != this.entity.frame) {
			this.entity.follow(f);

			// Straight up or down there is no heading to speak of.
			if (Math.abs(f.axes[7]) < 0.96f) {
				this.heading = this.headingBefore + Mth.wrapDegrees(this.entity.getYRot() - this.headingBefore);
			}
		}

		if (this.greeted != null && this.greeted.getVehicle() != this.entity) {
			this.greeted = null;
		}

		this.sounds.tick();
		Effects.tick(this);
	}

	// ---- Every frame --------------------------------------------------------------------------------------------

	/** Brings the car's shown state up to now. Cheap when called again within a frame. */
	public void prepare() {
		double time = RenderClock.frame();

		if (this.shown != null && time == this.lastShown) {
			return;
		}

		double passed = Mth.clamp(time - this.lastShown, 0, 4);
		this.lastShown = time;

		if (this.blend == null || this.shown == null) {
			this.blend = this.count == 0 ? null : CarFrame.lerp(this.frames[this.newest], this.frames[this.newest], 0, null);
		}

		this.shown = this.at(time, this.blend);

		if (this.shown == null) {
			return;
		}

		float t = this.statusTime <= this.beforeTime ? 1 : (float) Mth.clamp((time - this.beforeTime) / (this.statusTime - this.beforeTime), 0, 1);
		CarStatus a = this.before;
		CarStatus b = this.status;
		this.rpm = Mth.lerp(t, a.rpm, b.rpm);
		this.steer = Mth.lerp(t, a.steer, b.steer);
		this.speed = Mth.lerp(t, a.speed, b.speed);
		this.throttle = Mth.lerp(t, a.throttle, b.throttle);
		this.brake = Mth.lerp(t, a.brake, b.brake);
		this.frameTime = Minecraft.getInstance().isPaused() ? 0 : (float) (passed * 0.05 * this.timeScale);

		for (int i = 0; i < 4; i++) {
			this.spin[i] = (this.spin[i] + Mth.lerp(t, a.omega[i], b.omega[i]) * this.frameTime) % (Math.PI * 2);
			this.locate(this.model.wheels[i], this.hub[i], this.axle[i]);
		}

		this.posed = false;
	}

	/** Bends the bodywork to fit the shown shape. */
	void deform() {
		if (this.posed || this.shown == null || this.shown == this.posedFrame && this.shown != this.blend) {
			return;
		}

		this.posed = true;
		this.posedFrame = this.shown;
		this.pose.update(this.shown.px, this.shown.py, this.shown.pz, this.shown.axes);
		this.inspectGlass();
	}

	private void locate(WheelMount m, float[] centre, float[] axle) {
		double[] at = new double[6];

		for (int i = 0; i < 4; i++) {
			int n = m.hub[i];
			at[0] += m.centre[i] * this.shown.px[n];
			at[1] += m.centre[i] * this.shown.py[n];
			at[2] += m.centre[i] * this.shown.pz[n];
			at[3] += m.axle[i] * this.shown.px[n];
			at[4] += m.axle[i] * this.shown.py[n];
			at[5] += m.axle[i] * this.shown.pz[n];
		}

		double inv = 1 / (Math.sqrt(at[3] * at[3] + at[4] * at[4] + at[5] * at[5]) + 1e-9);

		for (int i = 0; i < 3; i++) {
			centre[i] = (float) at[i];
			axle[i] = (float) (at[3 + i] * inv);
		}
	}

	private void inspectGlass() {
		Mesh m = this.meshes.body.mesh;
		CarSkin.Pose p = this.pose;
		int panes = this.cracks.length;
		float[] worst = new float[panes];
		boolean pristine = p.totalDamage < 0.0015f;

		for (int q = 0; q < m.quadCount; q++) {
			if (this.pane[q] >= 0) {
				float d = p.torn[q] ? 1 : p.damage[m.quads[q * 4]];
				worst[this.pane[q]] = Math.max(worst[this.pane[q]], d);
			}
		}

		for (int i = 0; i < panes; i++) {
			if (pristine) {
				this.cracks[i] = 0;
				this.shattered[i] = false;
				continue;
			}

			this.cracks[i] = Math.max(this.cracks[i], worst[i]);
			// Windscreens are laminated and hold together; the rest falls out in crumbs.
			boolean gone = this.cracks[i] > (this.paneTag[i] == CarMeshes.WINDSCREEN ? 0.97f : 0.30f);

			if (gone && !this.shattered[i]) {
				this.shattered[i] = true;

				if (!this.firstLook) {
					Effects.shatter(this, i);
					this.sounds.glass(i, this);
				}
			}
		}

		this.firstLook = false;
	}

	// ---- Geometry helpers ---------------------------------------------------------------------------------------

	/** World position of a point given in factory coordinates, in the shape on screen. */
	public Vec3 point(double x, double y, double z) {
		return this.shown == null ? this.entity.point(x, y, z) : CarEntity.point(this.model, this.shown, x, y, z);
	}

	/** World position of a body vertex. */
	Vec3 vertex(int i) {
		return new Vec3(this.shown.x + this.pose.x[i], this.shown.y + this.pose.y[i], this.shown.z + this.pose.z[i]);
	}

	/** Velocity of the car in metres per second, from its last two client positions. */
	Vec3 velocity() {
		return new Vec3(this.entity.getX() - this.entity.xOld, this.entity.getY() - this.entity.yOld, this.entity.getZ() - this.entity.zOld).scale(20);
	}

	/** Speed the scenery passes at, undoing slow motion. */
	float trueSpeed() {
		return Math.abs(this.speed);
	}

	boolean blinkOn() {
		return System.nanoTime() / 1_000_000 % 720 < 380;
	}
}
