package dev.stratus.client.sim;

/** Client-side visual overrides, selected with {@code /stratus preview}. They never affect gameplay. */
public enum WeatherPreview {
	AUTO(0, 0, 0, 0, 0),
	CLEAR(0, 0, 0, 0, 0),
	DRIZZLE(0.35F, 0, 0, 0.55F, 0.1F),
	RAIN(0.85F, 0, 0, 1, 0.55F),
	STORM(1, 1, 0, 1, 0.85F),
	FOG(0, 0, 1, 0.3F, 0),
	AFTER_RAIN(0, 0, 0.12F, 0.95F, 0.8F);

	final float front;
	final float storm;
	final float fog;
	final float wetness;
	final float puddles;

	WeatherPreview(float front, float storm, float fog, float wetness, float puddles) {
		this.front = front;
		this.storm = storm;
		this.fog = fog;
		this.wetness = wetness;
		this.puddles = puddles;
	}
}
