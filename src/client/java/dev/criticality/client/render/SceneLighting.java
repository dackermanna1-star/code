package dev.criticality.client.render;

import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.attribute.EnvironmentAttributeProbe;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.level.dimension.DimensionType;
import org.joml.Vector3f;
import org.joml.Vector4fc;

/** Translates the state of Minecraft's sky into the light that reaches a cloud. */
final class SceneLighting {
	final Vector3f direction = new Vector3f(0.0F, 1.0F, 0.0F);
	final Vector3f color = new Vector3f();
	final Vector3f sky = new Vector3f();
	final Vector3f ground = new Vector3f();
	final Vector3f haze = new Vector3f();
	float strength;
	float rain;
	float night;

	void update(ClientLevel level, Camera camera, Vector4fc fog, float partialTick) {
		haze.set(fog.x(), fog.y(), fog.z());
		rain = level.getRainLevel(partialTick);
		if (!level.dimensionType().hasSkyLight()) {
			// Nether, End and custom caves: no sun, only the colour of the surrounding air.
			strength = 0.0F;
			night = 0.6F;
			sky.set(haze).mul(0.7F).add(0.09F, 0.085F, 0.09F);
			ground.set(haze).mul(0.4F).add(0.07F, 0.05F, 0.04F);
			direction.set(0.0F, 1.0F, 0.0F);
			color.set(1.0F);
			return;
		}
		EnvironmentAttributeProbe probe = camera.attributeProbe();
		float sunAngle = (float) Math.toRadians(probe.getValue(EnvironmentAttributes.SUN_ANGLE, partialTick));
		float sunY = (float) Math.cos(sunAngle);
		float day = smooth(-0.16F, 0.22F, sunY);
		night = 1.0F - day;
		float sun = smooth(-0.05F, 0.16F, sunY);
		float overcast = 1.0F - 0.82F * rain;
		if (sun > 0.0F) {
			orbit(sunAngle);
			strength = sun * overcast;
			// Low sun is filtered by a long path through the air.
			float height = smooth(0.0F, 0.42F, sunY);
			color.set(1.0F, 0.52F + 0.44F * height, 0.26F + 0.62F * height);
		} else {
			float moonAngle = (float) Math.toRadians(probe.getValue(EnvironmentAttributes.MOON_ANGLE, partialTick));
			orbit(moonAngle);
			float phase = DimensionType.MOON_BRIGHTNESS_PER_PHASE[probe.getValue(EnvironmentAttributes.MOON_PHASE, partialTick).index()];
			strength = (0.09F + 0.15F * phase) * smooth(0.0F, 0.25F, direction.y) * overcast;
			color.set(0.62F, 0.72F, 1.0F);
		}
		int rgb = probe.getValue(EnvironmentAttributes.SKY_COLOR, partialTick);
		float r = (rgb >> 16 & 0xFF) / 255.0F;
		float g = (rgb >> 8 & 0xFF) / 255.0F;
		float b = (rgb & 0xFF) / 255.0F;
		sky.set(r, g, b).mul(0.55F).add(0.12F * day + 0.030F, 0.12F * day + 0.036F, 0.12F * day + 0.055F);
		ground.set(0.30F, 0.27F, 0.22F).mul(Math.max(day * (1.0F - 0.4F * rain), 0.06F));
	}

	/** Celestial bodies circle around the north-south axis and stand overhead at angle zero. */
	private void orbit(float angle) {
		direction.set(-(float) Math.sin(angle), (float) Math.cos(angle), 0.06F).normalize();
	}

	private static float smooth(float a, float b, float x) {
		float k = Math.clamp((x - a) / (b - a), 0.0F, 1.0F);
		return k * k * (3.0F - 2.0F * k);
	}
}
