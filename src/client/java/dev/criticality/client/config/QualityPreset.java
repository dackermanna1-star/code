package dev.criticality.client.config;

/**
 * Cost budget of the volumetric renderer.
 *
 * @param resolution   side length of the volume buffer relative to the screen
 * @param maxPixels    hard ceiling for the volume buffer, so Retina and 4K screens do not multiply the cost
 * @param steps        ray march steps
 * @param lightTaps    samples towards the sun per lit step
 * @param detail       octaves of fine erosion noise, 0 to 2
 * @param shadowTaps   contact shadow samples per pixel while the fireball lights the terrain, 0 disables them
 * @param particles    particle count multiplier
 * @param fires        number of ground fires with smoke columns
 */
public record QualityPreset(float resolution, int maxPixels, int steps, int lightTaps, int detail, int shadowTaps, float particles, int fires) {
	public enum Level {
		LOW(new QualityPreset(0.22F, 110_000, 36, 1, 1, 0, 0.35F, 16)),
		MEDIUM(new QualityPreset(0.32F, 230_000, 48, 2, 2, 5, 0.7F, 32)),
		HIGH(new QualityPreset(0.42F, 480_000, 64, 3, 2, 10, 1.0F, 48)),
		CINEMATIC(new QualityPreset(0.55F, 1_200_000, 96, 5, 2, 18, 1.6F, 64));

		public final QualityPreset preset;

		Level(QualityPreset preset) {
			this.preset = preset;
		}
	}
}
