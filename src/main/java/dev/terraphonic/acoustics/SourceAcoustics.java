package dev.terraphonic.acoustics;

/** How one source reaches the listener: the result of {@link SourceSolver}, applied by the OpenAL layer. */
public final class SourceAcoustics {
	/** Linear gain and extra high-frequency gain of the dry signal. */
	public float gain = 1;
	public float gainHf = 1;
	/** Gain into the listener's own room reverb, the large-space reverb and the outdoor echo. */
	public float room;
	public float hall;
	public float echo;
	/** Extra high-frequency gain of all reverb sends. */
	public float wetHf = 1;
	/** Where the sound appears to come from, relative to its true position. */
	public float shiftX;
	public float shiftY;
	public float shiftZ;
	/** Length of the way the sound took. */
	public float distance;

	public void set(SourceAcoustics o) {
		gain = o.gain;
		gainHf = o.gainHf;
		room = o.room;
		hall = o.hall;
		echo = o.echo;
		wetHf = o.wetHf;
		shiftX = o.shiftX;
		shiftY = o.shiftY;
		shiftZ = o.shiftZ;
		distance = o.distance;
	}

	/** Moves towards a target; k = 1 snaps. */
	public void approach(SourceAcoustics o, float k) {
		gain += (o.gain - gain) * k;
		gainHf += (o.gainHf - gainHf) * k;
		room += (o.room - room) * k;
		hall += (o.hall - hall) * k;
		echo += (o.echo - echo) * k;
		wetHf += (o.wetHf - wetHf) * k;
		shiftX += (o.shiftX - shiftX) * k;
		shiftY += (o.shiftY - shiftY) * k;
		shiftZ += (o.shiftZ - shiftZ) * k;
		distance += (o.distance - distance) * k;
	}
}
