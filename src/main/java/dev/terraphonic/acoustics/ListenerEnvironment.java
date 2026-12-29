package dev.terraphonic.acoustics;

/**
 * What the space around a point sounds like, derived from traced geometry rather than from presets.
 *
 * @param enclosure    0 in the open, 1 when every direction hits something nearby
 * @param skyOpenness  fraction of the upper hemisphere that sees the sky
 * @param decay        reverberation time RT60 at low/mid frequencies, seconds
 * @param decayHfRatio ratio of high- to low-frequency decay time
 * @param meanFreePath average distance between reflections, blocks
 * @param volume       estimated volume of the space, cubic blocks
 * @param firstDelay   arrival of the first reflections, seconds
 * @param tunnel       0 for compact rooms, 1 for long narrow passages
 * @param echo         strength of discrete late echoes off distant hard surfaces
 * @param echoDelay    their round-trip delay, seconds
 * @param hardness     0 soft surroundings (snow, wool, soil), 1 bare rock or metal
 * @param longestX     direction of the longest open sight line
 */
public record ListenerEnvironment(
		float enclosure, float skyOpenness, float decay, float decayHfRatio, float meanFreePath, float volume,
		float firstDelay, float tunnel, float echo, float echoDelay, float hardness,
		float longestX, float longestY, float longestZ, float longest) {

	public static final ListenerEnvironment OPEN_AIR = new ListenerEnvironment(0, 1, 0.3f, 0.5f, 64, 1e6f, 0.1f, 0, 0, 0.3f, 0.3f, 1, 0, 0, 64);

	/** Eases one estimate towards another so that walking through a doorway is a transition, not a switch. */
	public ListenerEnvironment towards(ListenerEnvironment o, float k) {
		return new ListenerEnvironment(
				mix(enclosure, o.enclosure, k), mix(skyOpenness, o.skyOpenness, k), mix(decay, o.decay, k), mix(decayHfRatio, o.decayHfRatio, k),
				mix(meanFreePath, o.meanFreePath, k), mix(volume, o.volume, k), mix(firstDelay, o.firstDelay, k), mix(tunnel, o.tunnel, k),
				mix(echo, o.echo, k), mix(echoDelay, o.echoDelay, k), mix(hardness, o.hardness, k),
				o.longestX, o.longestY, o.longestZ, o.longest);
	}

	private static float mix(float a, float b, float k) {
		return a + (b - a) * k;
	}

	/**
	 * Loudness of the reverberant field as a linear gain. Physics says its energy goes with RT60 / volume
	 * (a tiled bathroom is loud, a cathedral of the same material is not); the exponent and offset
	 * compress that range so that small rooms stay comfortable and big caves stay audible.
	 */
	public float reverbLevel() {
		double energy = 1248 * decay / Math.max(20, volume); // relative to the direct sound at two metres
		return (float) Math.pow(10, Math.clamp(4 * Math.log10(energy) - 5, -14, -1.5) / 20);
	}
}
