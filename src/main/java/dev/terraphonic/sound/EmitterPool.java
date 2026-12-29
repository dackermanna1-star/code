package dev.terraphonic.sound;

import dev.terraphonic.Terraphonic;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Decides which of many possible looping sources actually get a voice.
 *
 * <p>Each pass a system offers every candidate it knows with a stable key. The most audible ones
 * win; those already playing get a bonus so that two equally loud candidates do not trade places.
 * Losers fade out rather than stop.
 */
public final class EmitterPool {
	private static final class Offer {
		final long key;
		final SoundFamily family;
		final double x;
		final double y;
		final double z;
		final float gain;
		final float pitch;
		double score;

		Offer(long key, SoundFamily family, double x, double y, double z, float gain, float pitch) {
			this.key = key;
			this.family = family;
			this.x = x;
			this.y = y;
			this.z = z;
			this.gain = gain;
			this.pitch = pitch;
		}
	}

	private record Key(long key, SoundFamily family) {
	}

	private final Mixer mixer;
	private final float fadeSeconds;
	private final Map<Key, LoopVoice> playing = new HashMap<>();
	private final List<Offer> offers = new ArrayList<>();

	public EmitterPool(Mixer mixer, float fadeSeconds) {
		this.mixer = mixer;
		this.fadeSeconds = fadeSeconds;
	}

	public void offer(long key, SoundFamily family, double x, double y, double z, float gain) {
		offer(key, family, x, y, z, gain, 1);
	}

	public void offer(long key, SoundFamily family, double x, double y, double z, float gain, float pitch) {
		if (gain > 0.01f) {
			offers.add(new Offer(key, family, x, y, z, gain, pitch));
		}
	}

	/** Gives voices to the best offers of this pass. */
	public void commit(int limit) {
		Vec3 ear = mixer.ear();
		for (Offer offer : offers) {
			double distance = Math.sqrt(ear.distanceToSqr(offer.x, offer.y, offer.z));
			double audible = offer.gain * Math.max(0, 1 - distance / offer.family.range) / (1 + distance * 0.08);
			offer.score = playing.containsKey(new Key(offer.key, offer.family)) ? audible * 1.4 : audible;
		}
		offers.removeIf(offer -> offer.score < 0.006 || offer.family.category.volume(Terraphonic.config()) <= 0);
		offers.sort((a, b) -> Double.compare(b.score, a.score));
		Map<Key, Offer> chosen = new HashMap<>();
		for (Offer offer : offers) {
			if (chosen.size() >= limit) {
				break;
			}
			chosen.putIfAbsent(new Key(offer.key, offer.family), offer);
		}
		offers.clear();

		for (Iterator<Map.Entry<Key, LoopVoice>> it = playing.entrySet().iterator(); it.hasNext(); ) {
			Map.Entry<Key, LoopVoice> entry = it.next();
			LoopVoice voice = entry.getValue();
			Offer offer = chosen.remove(entry.getKey());
			if (offer == null || !mixer.isPlaying(voice)) {
				voice.release();
				it.remove();
			} else {
				voice.gain(offer.gain).pitch(offer.pitch).at(offer.x, offer.y, offer.z);
			}
		}
		for (Map.Entry<Key, Offer> entry : chosen.entrySet()) {
			Offer offer = entry.getValue();
			LoopVoice voice = mixer.loop(offer.family, offer.x, offer.y, offer.z);
			voice.gain(offer.gain).pitch(offer.pitch).fade(fadeSeconds);
			playing.put(entry.getKey(), voice);
		}
	}

	public void releaseAll() {
		playing.values().forEach(LoopVoice::release);
		playing.clear();
		offers.clear();
	}

	public int size() {
		return playing.size();
	}
}
