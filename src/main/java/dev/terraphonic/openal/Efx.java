package dev.terraphonic.openal;

import dev.terraphonic.Terraphonic;
import dev.terraphonic.acoustics.ListenerEnvironment;
import dev.terraphonic.acoustics.SourceAcoustics;
import org.lwjgl.openal.AL10;
import org.lwjgl.openal.AL11;
import org.lwjgl.openal.ALC10;
import org.lwjgl.openal.EXTEfx;
import org.lwjgl.openal.EXTSourceRadius;
import org.lwjgl.openal.SOFTHRTF;

import static org.lwjgl.openal.EXTEfx.*;

/**
 * Thin owner of the OpenAL EFX objects: up to three reverb buses and the filters that feed them.
 *
 * <ul>
 * <li>bus 0, <b>room</b>: follows the measured acoustics of wherever the listener stands</li>
 * <li>bus 1, <b>hall</b>: a large stone space, for sources that sit in one while the listener does not</li>
 * <li>bus 2, <b>echo</b>: discrete late reflections off distant cliffs, tree lines and buildings</li>
 * </ul>
 *
 * Everything except {@link #create} runs on Minecraft's sound thread.
 */
public final class Efx {
	private static final int ROOM = 0;
	private static final int HALL = 1;
	private static final int ECHO = 2;

	/** Share of its distance over which a source is spread for plain stereo; see {@link #route}. */
	private static final float STEREO_SPREAD = 0.8f;

	private boolean ready;
	private boolean spreads;
	private boolean hrtf;
	private int buses;
	private final int[] slots = new int[3];
	private final int[] effects = new int[3];
	private int dryFilter;
	private int wetFilter;
	private ListenerEnvironment applied;
	private float appliedLevel = -1;

	/** Number of auxiliary sends requested when Minecraft creates its context. */
	public static int requestedSends() {
		return 3;
	}

	public void create(long device, int wantedBuses) {
		ready = false;
		buses = 0;
		applied = null;
		if (!ALC10.alcIsExtensionPresent(device, "ALC_EXT_EFX")) {
			Terraphonic.LOGGER.warn("This OpenAL device has no EFX support; occlusion filtering and reverb are unavailable");
			return;
		}
		int available = ALC10.alcGetInteger(device, ALC_MAX_AUXILIARY_SENDS);
		spreads = AL10.alIsExtensionPresent("AL_EXT_SOURCE_RADIUS");
		hrtf = ALC10.alcIsExtensionPresent(device, "ALC_SOFT_HRTF") && ALC10.alcGetInteger(device, SOFTHRTF.ALC_HRTF_SOFT) == ALC10.ALC_TRUE;
		AL10.alGetError();
		dryFilter = lowPass();
		wetFilter = lowPass();
		if (failed("filters")) {
			return;
		}
		int wanted = Math.min(Math.min(wantedBuses, available), slots.length);
		for (int i = 0; i < wanted; i++) {
			int slot = alGenAuxiliaryEffectSlots();
			int effect = alGenEffects();
			alEffecti(effect, AL_EFFECT_TYPE, AL_EFFECT_EAXREVERB);
			if (failed("reverb bus " + i)) {
				break;
			}
			slots[i] = slot;
			effects[i] = effect;
			buses++;
		}
		ready = true;
		if (buses > HALL) {
			hall();
		}
		Terraphonic.LOGGER.info("EFX ready: {} reverb bus(es), {} auxiliary sends available", buses, available);
	}

	public void destroy() {
		if (!ready) {
			return;
		}
		ready = false;
		for (int i = 0; i < buses; i++) {
			alAuxiliaryEffectSloti(slots[i], AL_EFFECTSLOT_EFFECT, AL_EFFECT_NULL);
			alDeleteAuxiliaryEffectSlots(slots[i]);
			alDeleteEffects(effects[i]);
		}
		alDeleteFilters(dryFilter);
		alDeleteFilters(wetFilter);
		buses = 0;
		AL10.alGetError();
	}

	public boolean isReady() {
		return ready;
	}

	public int buses() {
		return buses;
	}

	/** Routes one source. OpenAL copies filter settings on assignment, so two filters serve everyone. */
	public void route(int source, SourceAcoustics a) {
		if (!ready) {
			return;
		}
		filter(dryFilter, a.gain, a.gainHf);
		AL10.alSourcei(source, AL_DIRECT_FILTER, dryFilter);
		send(source, ROOM, a.room, a.wetHf);
		send(source, HALL, a.hall, a.wetHf);
		send(source, ECHO, a.echo, a.wetHf * 0.8f);
		if (spreads) {
			// Without HRTF, OpenAL pans a sound at your side entirely into one ear, which no real sound
			// ever does. A little width lets it cross the head; HRTF does that properly by itself.
			AL10.alSourcef(source, EXTSourceRadius.AL_SOURCE_RADIUS, hrtf ? 0.3f : STEREO_SPREAD * a.distance);
		}
	}

	/** Dry signal only: interface-like and head-relative sounds. */
	public void routeDry(int source, float gain, float gainHf) {
		if (!ready) {
			return;
		}
		filter(dryFilter, gain, gainHf);
		AL10.alSourcei(source, AL_DIRECT_FILTER, dryFilter);
		for (int i = 0; i < buses; i++) {
			AL11.alSource3i(source, AL_AUXILIARY_SEND_FILTER, AL_EFFECTSLOT_NULL, i, AL_FILTER_NULL);
		}
	}

	private void send(int source, int bus, float gain, float gainHf) {
		if (bus >= buses) {
			return;
		}
		if (gain < 0.004f) {
			AL11.alSource3i(source, AL_AUXILIARY_SEND_FILTER, AL_EFFECTSLOT_NULL, bus, AL_FILTER_NULL);
			return;
		}
		filter(wetFilter, gain, gainHf);
		AL11.alSource3i(source, AL_AUXILIARY_SEND_FILTER, slots[bus], bus, wetFilter);
	}

	/** Retunes the room and echo buses if the environment has changed audibly. */
	public void follow(ListenerEnvironment e, float level) {
		if (!ready || buses == 0 || applied != null && level == appliedLevel && !audiblyDifferent(applied, e)) {
			return;
		}
		applied = e;
		appliedLevel = level;
		int fx = effects[ROOM];
		float mfp = Math.max(0.5f, e.meanFreePath());
		alEffectf(fx, AL_EAXREVERB_DENSITY, clamp((float) Math.sqrt(e.volume()) / 55, 0.12f, 1));
		alEffectf(fx, AL_EAXREVERB_DIFFUSION, clamp(1 - 0.4f * e.tunnel(), 0.3f, 1));
		alEffectf(fx, AL_EAXREVERB_GAIN, clamp(0.62f * level * e.reverbLevel(), 0, 1));
		alEffectf(fx, AL_EAXREVERB_GAINHF, clamp(0.45f + 0.5f * e.hardness(), 0, 1));
		alEffectf(fx, AL_EAXREVERB_GAINLF, 0.9f);
		alEffectf(fx, AL_EAXREVERB_DECAY_TIME, clamp(e.decay(), 0.1f, 8));
		alEffectf(fx, AL_EAXREVERB_DECAY_HFRATIO, clamp(e.decayHfRatio(), 0.1f, 1.3f));
		alEffectf(fx, AL_EAXREVERB_DECAY_LFRATIO, 1.05f);
		alEffectf(fx, AL_EAXREVERB_REFLECTIONS_GAIN, clamp(0.12f + 0.75f * e.hardness() * e.enclosure() / (1 + e.firstDelay() * 22), 0, 3));
		alEffectf(fx, AL_EAXREVERB_REFLECTIONS_DELAY, clamp(e.firstDelay(), 0.002f, 0.3f));
		alEffectf(fx, AL_EAXREVERB_LATE_REVERB_GAIN, clamp(0.9f + 0.5f * e.hardness(), 0, 10));
		alEffectf(fx, AL_EAXREVERB_LATE_REVERB_DELAY, clamp(mfp / 343, 0.004f, 0.1f));
		alEffectf(fx, AL_EAXREVERB_ECHO_TIME, clamp(mfp * 4 / 343, 0.075f, 0.25f));
		alEffectf(fx, AL_EAXREVERB_ECHO_DEPTH, clamp(0.45f * e.tunnel() * e.hardness(), 0, 1));
		alEffectf(fx, AL_EAXREVERB_AIR_ABSORPTION_GAINHF, 0.988f);
		alEffecti(fx, AL_EAXREVERB_DECAY_HFLIMIT, AL10.AL_TRUE);
		commit(ROOM);
		if (buses > ECHO) {
			fx = effects[ECHO];
			alEffectf(fx, AL_EAXREVERB_DENSITY, 0.35f);
			alEffectf(fx, AL_EAXREVERB_DIFFUSION, 0.35f);
			alEffectf(fx, AL_EAXREVERB_GAIN, clamp(0.3f * level, 0, 1));
			alEffectf(fx, AL_EAXREVERB_GAINHF, 0.35f);
			alEffectf(fx, AL_EAXREVERB_DECAY_TIME, clamp(1.1f + e.echoDelay() * 2, 0.8f, 2.4f));
			alEffectf(fx, AL_EAXREVERB_DECAY_HFRATIO, 0.35f);
			alEffectf(fx, AL_EAXREVERB_REFLECTIONS_GAIN, 0.7f);
			alEffectf(fx, AL_EAXREVERB_REFLECTIONS_DELAY, clamp(e.echoDelay(), 0.08f, 0.3f));
			alEffectf(fx, AL_EAXREVERB_LATE_REVERB_GAIN, 0.35f);
			alEffectf(fx, AL_EAXREVERB_LATE_REVERB_DELAY, 0.1f);
			alEffectf(fx, AL_EAXREVERB_ECHO_TIME, 0.25f);
			alEffectf(fx, AL_EAXREVERB_ECHO_DEPTH, 0.8f);
			commit(ECHO);
		}
	}

	private void hall() {
		int fx = effects[HALL];
		alEffectf(fx, AL_EAXREVERB_DENSITY, 1);
		alEffectf(fx, AL_EAXREVERB_DIFFUSION, 0.95f);
		alEffectf(fx, AL_EAXREVERB_GAIN, 0.34f);
		alEffectf(fx, AL_EAXREVERB_GAINHF, 0.6f);
		alEffectf(fx, AL_EAXREVERB_DECAY_TIME, 3.8f);
		alEffectf(fx, AL_EAXREVERB_DECAY_HFRATIO, 0.45f);
		alEffectf(fx, AL_EAXREVERB_REFLECTIONS_GAIN, 0.12f);
		alEffectf(fx, AL_EAXREVERB_REFLECTIONS_DELAY, 0.045f);
		alEffectf(fx, AL_EAXREVERB_LATE_REVERB_GAIN, 1.3f);
		alEffectf(fx, AL_EAXREVERB_LATE_REVERB_DELAY, 0.05f);
		commit(HALL);
	}

	private void commit(int bus) {
		alAuxiliaryEffectSloti(slots[bus], AL_EFFECTSLOT_EFFECT, effects[bus]);
		failed("reverb update");
	}

	private static boolean audiblyDifferent(ListenerEnvironment a, ListenerEnvironment b) {
		return differs(a.decay(), b.decay(), 0.06f) || differs(a.reverbLevel(), b.reverbLevel(), 0.06f) || differs(a.decayHfRatio(), b.decayHfRatio(), 0.08f) || differs(a.meanFreePath(), b.meanFreePath(), 0.1f)
				|| Math.abs(a.enclosure() - b.enclosure()) > 0.03f || Math.abs(a.hardness() - b.hardness()) > 0.05f || Math.abs(a.tunnel() - b.tunnel()) > 0.08f
				|| differs(a.firstDelay(), b.firstDelay(), 0.12f) || differs(a.echoDelay(), b.echoDelay(), 0.12f);
	}

	private static boolean differs(float a, float b, float relative) {
		return Math.abs(a - b) > relative * Math.max(Math.abs(a), 0.02f);
	}

	private static void filter(int filter, float gain, float gainHf) {
		alFilterf(filter, AL_LOWPASS_GAIN, clamp(gain, 0, 1));
		alFilterf(filter, AL_LOWPASS_GAINHF, clamp(gainHf, 0, 1));
	}

	private static int lowPass() {
		int filter = EXTEfx.alGenFilters();
		alFilteri(filter, AL_FILTER_TYPE, AL_FILTER_LOWPASS);
		return filter;
	}

	private static float clamp(float v, float lo, float hi) {
		return v > lo ? Math.min(v, hi) : lo; // NaN falls through to lo
	}

	private static boolean failed(String what) {
		int error = AL10.alGetError();
		if (error != AL10.AL_NO_ERROR) {
			Terraphonic.LOGGER.warn("OpenAL error {} while setting up {}", AL10.alGetString(error), what);
			return true;
		}
		return false;
	}
}
