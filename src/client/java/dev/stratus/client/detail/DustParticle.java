package dev.stratus.client.detail;

import dev.stratus.client.sim.WindSimulator;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.SingleQuadParticle;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.util.Mth;

/** A soft puff of dry ground, picked up by the wind close to the surface. */
final class DustParticle extends SingleQuadParticle {
	private final WindSimulator wind;
	private final float peakAlpha;
	private final float startSize;

	DustParticle(ClientLevel level, double x, double y, double z, TextureAtlasSprite sprite, WindSimulator wind, int color, float strength) {
		super(level, x, y, z, sprite);
		this.wind = wind;
		float shade = 0.85F + 0.15F * this.random.nextFloat();
		this.setColor((color >> 16 & 255) / 255.0F * shade, (color >> 8 & 255) / 255.0F * shade, (color & 255) / 255.0F * shade);
		this.peakAlpha = (0.10F + 0.16F * this.random.nextFloat()) * strength;
		this.alpha = 0.0F;
		this.startSize = 0.10F + 0.16F * this.random.nextFloat();
		this.setSize(0.1F, 0.1F);
		this.lifetime = 24 + this.random.nextInt(30);
		this.yd = 0.01 + 0.02 * this.random.nextFloat();
	}

	@Override
	public void tick() {
		this.xo = this.x;
		this.yo = this.y;
		this.zo = this.z;
		if (this.age++ >= this.lifetime) {
			this.remove();
			return;
		}

		float life = this.age / (float) this.lifetime;
		this.alpha = this.peakAlpha * Mth.sin(life * Mth.PI);
		float speed = this.wind.speedAt(this.x, this.z) / 20.0F * 0.7F;
		this.xd += (this.wind.dirX() * speed - this.xd) * 0.12;
		this.zd += (this.wind.dirZ() * speed - this.zd) * 0.12;
		this.yd = this.yd * 0.94 + (this.random.nextFloat() - 0.48F) * 0.004;
		this.move(this.xd, this.yd, this.zd);
	}

	@Override
	public float getQuadSize(float partialTick) {
		return this.startSize * (1.0F + 1.8F * (this.age + partialTick) / this.lifetime);
	}

	@Override
	protected Layer getLayer() {
		return Layer.TRANSLUCENT;
	}
}
