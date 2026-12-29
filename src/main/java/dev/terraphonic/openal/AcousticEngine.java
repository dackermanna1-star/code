package dev.terraphonic.openal;

import dev.terraphonic.Terraphonic;
import dev.terraphonic.acoustics.AcousticView;
import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.acoustics.EnvironmentProbe;
import dev.terraphonic.acoustics.ListenerEnvironment;
import dev.terraphonic.acoustics.PropagationField;
import dev.terraphonic.acoustics.SectionCache;
import dev.terraphonic.acoustics.SourceAcoustics;
import dev.terraphonic.acoustics.SourceSolver;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.sound.HeadRelative;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.FogType;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Joins world and sound card: keeps the acoustic snapshot current, runs the expensive analysis on a
 * single background thread and feeds the results to OpenAL.
 *
 * <p>Threads: the <b>client thread</b> captures sections, registers new sounds and solves each of
 * them once so that it starts out correctly filtered; the <b>worker</b> re-solves playing sounds and
 * recomputes room and propagation data; the <b>sound thread</b> only applies finished numbers. Data
 * passes between them as immutable objects through volatile fields.
 */
public final class AcousticEngine {
	private final Efx efx = new Efx();
	private final SectionCache sections = new SectionCache();
	private final List<Voice> voices = new ArrayList<>();
	private final List<BedRoute> beds = new ArrayList<>();
	private final SourceSolver clientSolver = new SourceSolver();
	private final SourceSolver workerSolver = new SourceSolver();
	private final EnvironmentProbe probe = new EnvironmentProbe();
	private final AtomicBoolean busy = new AtomicBoolean();
	private final ExecutorService worker = Executors.newSingleThreadExecutor(task -> {
		Thread thread = new Thread(task, "Terraphonic acoustics");
		thread.setDaemon(true);
		thread.setPriority(Thread.NORM_PRIORITY - 1);
		return thread;
	});

	private volatile PropagationField field = PropagationField.NONE;
	private volatile ListenerEnvironment measured = ListenerEnvironment.OPEN_AIR;
	private volatile long fieldNanos;
	private volatile long solveNanos;
	private ListenerEnvironment environment = ListenerEnvironment.OPEN_AIR;
	private volatile SourceSolver.Scene scene;
	private Executor soundThread = Runnable::run;
	private ClientLevel level;
	private long tick;
	private long nextProbe;
	private long nextField;
	private long fieldCell = Long.MIN_VALUE;
	private AcousticView fieldView;
	private float shock;
	private boolean submerged;
	private Vec3 ear = Vec3.ZERO;

	/** Remembers what a head-relative layer was last filtered with. */
	private static final class BedRoute {
		final HeadRelative bed;
		final ChannelAccess.ChannelHandle handle;
		float hf = -1;

		BedRoute(HeadRelative bed, ChannelAccess.ChannelHandle handle) {
			this.bed = bed;
			this.handle = handle;
		}
	}

	// ---- device lifecycle -------------------------------------------------------------------

	/** Client thread, right after Minecraft has made its OpenAL context current. */
	public void deviceOpened(long device) {
		voices.clear();
		beds.clear();
		efx.create(device, config().physicsActive() ? config().reverbQuality.buses : 0);
	}

	public void deviceClosing() {
		voices.clear();
		beds.clear();
		efx.destroy();
	}

	public void setSoundThread(Executor executor) {
		soundThread = executor;
	}

	// ---- world lifecycle --------------------------------------------------------------------

	public void blockChanged(int x, int y, int z) {
		sections.markDirty(x, y, z);
	}

	public void chunkChanged(int chunkX, int chunkZ) {
		sections.forgetChunk(chunkX, chunkZ);
	}

	public void tagsChanged() {
		BlockTraits.invalidate();
		sections.clear();
	}

	private void levelChanged(ClientLevel next) {
		level = next;
		sections.clear();
		field = PropagationField.NONE;
		measured = ListenerEnvironment.OPEN_AIR;
		environment = ListenerEnvironment.OPEN_AIR;
		fieldCell = Long.MIN_VALUE;
		fieldView = null;
		scene = null;
		shock = 0;
	}

	// ---- per tick ---------------------------------------------------------------------------

	public void tick(Minecraft client) {
		if (client.level != level) {
			levelChanged(client.level);
		}
		if (level == null) {
			return;
		}
		tick++;
		TerraphonicConfig config = config();
		Camera camera = client.gameRenderer.getMainCamera();
		ear = camera.isInitialized() ? camera.position() : client.player != null ? client.player.getEyePosition() : Vec3.ZERO;
		submerged = camera.isInitialized() && camera.getFluidInCamera() == FogType.WATER;
		shock *= 0.93f;

		sections.tick(level, ear.x, ear.y, ear.z, config.environmentalDetail.sectionsPerTick);
		environment = environment.towards(measured, 0.14f);
		AcousticView view = sections.view();
		boolean physics = config.physicsActive();
		scene = new SourceSolver.Scene(view, field, environment, ear.x, ear.y, ear.z,
				physics ? config.occlusionQuality.rays : 0, physics && config.propagation, efx.buses() > 0 && physics ? config.reverbStrength : 0,
				1 - 0.92f * shock, submerged);

		for (int i = voices.size() - 1; i >= 0; i--) {
			Voice voice = voices.get(i);
			if (voice.handle.isStopped()) {
				voices.remove(i);
			} else {
				voice.follow();
			}
		}
		beds.removeIf(route -> route.handle.isStopped());
		beds.forEach(this::updateBed);
		if (tick % 3 == 0 && efx.buses() > 0) {
			ListenerEnvironment now = environment;
			soundThread.execute(() -> efx.follow(now, 1));
		}
		dispatch(config, view, ear);
	}

	/** Hands the worker its next batch, unless it is still busy with the previous one. */
	private void dispatch(TerraphonicConfig config, AcousticView view, Vec3 ear) {
		if (!busy.compareAndSet(false, true)) {
			return;
		}
		long cell = net.minecraft.core.BlockPos.asLong((int) Math.floor(ear.x), (int) Math.floor(ear.y), (int) Math.floor(ear.z));
		boolean needField = tick >= nextField && (cell != fieldCell || view != fieldView);
		boolean needProbe = tick >= nextProbe;
		if (needField) {
			fieldCell = cell;
			fieldView = view;
			// Never spend more than a few percent of one core on this, however slow the machine.
			nextField = tick + Math.max(5, fieldNanos / 1_000_000);
		}
		if (needProbe) {
			nextProbe = tick + 6;
		}
		List<Voice> batch = tick % 2 == 0 ? List.copyOf(voices) : List.of();
		if (!needField && !needProbe && batch.isEmpty()) {
			busy.set(false);
			return;
		}
		SourceSolver.Scene now = scene;
		boolean sky = level.dimensionType().hasSkyLight() || level.dimension() == Level.END;
		int radius = config.environmentalDetail.fieldRadius;
		int rays = config.environmentalDetail.probeRays;
		worker.execute(() -> {
			try {
				long start = System.nanoTime();
				PropagationField f = now.field();
				if (needField) {
					f = PropagationField.build(view, ear.x, ear.y, ear.z, radius, radius * 3 / 5, sky);
					field = f;
					fieldNanos = System.nanoTime() - start;
				}
				if (needProbe) {
					measured = probe.probe(view, ear.x, ear.y, ear.z, rays, 3);
				}
				start = System.nanoTime();
				SourceSolver.Scene scene = needField ? new SourceSolver.Scene(now.view(), f, now.environment(), now.x(), now.y(), now.z(),
						now.occlusionRays(), now.propagation(), now.reverb(), now.damping(), now.submerged()) : now;
				for (Voice voice : batch) {
					workerSolver.solve(scene, voice.x, voice.y, voice.z, voice.range, voice.target);
					SourceAcoustics result = new SourceAcoustics();
					result.set(voice.target);
					voice.handle.execute(channel -> voice.apply(efx, (ChannelExt) channel, result, 0.4f));
				}
				if (!batch.isEmpty()) {
					solveNanos = System.nanoTime() - start;
				}
			} catch (RuntimeException e) {
				Terraphonic.LOGGER.error("Acoustics pass failed", e);
			} finally {
				busy.set(false);
			}
		});
	}

	// ---- sounds -----------------------------------------------------------------------------

	/** Client thread, before the channel has been configured or started. */
	public void soundStarted(SoundInstance instance, ChannelAccess.ChannelHandle handle, float range) {
		if (!efx.isReady()) {
			return;
		}
		SoundSource source = instance.getSource();
		if (instance instanceof HeadRelative wide) {
			// Our own ambience beds decide for themselves how muffled they are.
			BedRoute route = new BedRoute(wide, handle);
			beds.add(route);
			updateBed(route);
			return;
		}
		if (instance.isRelative() || source == SoundSource.MUSIC || source == SoundSource.UI || source == SoundSource.VOICE || level == null) {
			return;
		}
		SourceSolver.Scene now = scene;
		if (now == null) {
			return;
		}
		Voice voice = new Voice(instance, handle, instance.getAttenuation() == SoundInstance.Attenuation.LINEAR ? range : 0);
		clientSolver.solve(now, voice.x, voice.y, voice.z, voice.range, voice.target);
		SourceAcoustics first = new SourceAcoustics();
		first.set(voice.target);
		handle.execute(channel -> voice.apply(efx, (ChannelExt) channel, first, 1));
		voices.add(voice);
	}

	private void updateBed(BedRoute route) {
		float gain = route.bed.filterGain();
		float hf = route.bed.filterGainHf() * (submerged ? 0.15f : 1) * (1 - 0.92f * shock);
		if (Math.abs(hf - route.hf) > 0.008f) {
			route.hf = hf;
			route.handle.execute(channel -> efx.routeDry(((ChannelExt) channel).terraphonic$source(), gain, hf));
		}
	}

	/** Brief loss of high-frequency hearing after a nearby blast, 0..1. */
	public void deafen(float amount) {
		shock = Math.min(1, Math.max(shock, amount));
	}

	// ---- queries ----------------------------------------------------------------------------

	public AcousticView view() {
		return sections.view();
	}

	public PropagationField field() {
		return field;
	}

	public ListenerEnvironment environment() {
		return environment;
	}

	/** Where the listener's head is. */
	public Vec3 ear() {
		return ear;
	}

	public boolean submerged() {
		return submerged;
	}

	public int trackedVoices() {
		return voices.size();
	}

	public int pendingSections() {
		return sections.missing();
	}

	public double fieldMillis() {
		return fieldNanos / 1e6;
	}

	public double solveMillis() {
		return solveNanos / 1e6;
	}

	public int reverbBuses() {
		return efx.buses();
	}

	private static TerraphonicConfig config() {
		return Terraphonic.config();
	}
}
