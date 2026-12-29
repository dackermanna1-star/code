package dev.upheaval.client.audio;

import dev.upheaval.Upheaval;
import org.lwjgl.openal.AL10;
import org.lwjgl.openal.AL11;
import org.lwjgl.openal.ALC10;
import org.lwjgl.openal.EXTEfx;

/**
 * One reverb and one reusable filter on the game's own OpenAL context, through the EFX extension. Everything here runs
 * on the sound thread. If the device has no EFX, or anything fails, sounds simply play dry.
 */
final class ReverbBus {
    private long context;
    private boolean available;
    private int slot;
    private int effect;
    private int filter;
    private AcousticProbe.Room applied;

    /**
     * Sets how one source reaches the listener directly and through the room.
     *
     * @param clarity share of high frequencies in the direct sound, 0..1
     */
    void route(int source, float direct, float clarity, float wet, AcousticProbe.Room room) {
        if (!this.ready()) {
            return;
        }
        EXTEfx.alFilterf(this.filter, EXTEfx.AL_LOWPASS_GAIN, direct);
        EXTEfx.alFilterf(this.filter, EXTEfx.AL_LOWPASS_GAINHF, clarity);
        AL10.alSourcei(source, EXTEfx.AL_DIRECT_FILTER, this.filter);
        if (wet > 0.01f) {
            this.apply(room);
            EXTEfx.alFilterf(this.filter, EXTEfx.AL_LOWPASS_GAIN, Math.min(wet, 1f));
            EXTEfx.alFilterf(this.filter, EXTEfx.AL_LOWPASS_GAINHF, Math.min(clarity + 0.2f, 1f));
            AL11.alSource3i(source, EXTEfx.AL_AUXILIARY_SEND_FILTER, this.slot, 0, this.filter);
        }
        AL10.alGetError();
    }

    private void apply(AcousticProbe.Room r) {
        if (r.equals(this.applied)) {
            return;
        }
        this.applied = r;
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_DECAY_TIME, r.decay());
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_DECAY_HFRATIO, r.decayHf());
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_GAIN, 0.5f);
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_GAINHF, 0.75f);
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_REFLECTIONS_GAIN, 0.35f);
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_REFLECTIONS_DELAY, r.delay());
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_LATE_REVERB_GAIN, 1.4f);
        EXTEfx.alEffectf(this.effect, EXTEfx.AL_REVERB_LATE_REVERB_DELAY, Math.min(r.delay() * 0.8f, 0.1f));
        // Attaching copies the parameters; without this, changes above would have no effect.
        EXTEfx.alAuxiliaryEffectSloti(this.slot, EXTEfx.AL_EFFECTSLOT_EFFECT, this.effect);
    }

    /** The game rebuilds its context when the output device changes, which invalidates every object we made. */
    private boolean ready() {
        long current = ALC10.alcGetCurrentContext();
        if (current == this.context) {
            return this.available;
        }
        this.context = current;
        this.available = false;
        this.applied = null;
        if (current == 0L || !ALC10.alcIsExtensionPresent(ALC10.alcGetContextsDevice(current), "ALC_EXT_EFX")) {
            Upheaval.LOGGER.info("OpenAL EFX is not available; destruction sounds will play without reverb");
            return false;
        }
        AL10.alGetError();
        this.slot = EXTEfx.alGenAuxiliaryEffectSlots();
        this.effect = EXTEfx.alGenEffects();
        this.filter = EXTEfx.alGenFilters();
        EXTEfx.alEffecti(this.effect, EXTEfx.AL_EFFECT_TYPE, EXTEfx.AL_EFFECT_REVERB);
        EXTEfx.alFilteri(this.filter, EXTEfx.AL_FILTER_TYPE, EXTEfx.AL_FILTER_LOWPASS);
        int error = AL10.alGetError();
        this.available = error == AL10.AL_NO_ERROR;
        if (!this.available) {
            Upheaval.LOGGER.warn("Could not set up reverb (OpenAL error {})", error);
        }
        return this.available;
    }
}
