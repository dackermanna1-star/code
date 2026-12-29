package dev.stratus.client.detail;

import dev.stratus.client.sim.WindSimulator;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.SingleQuadParticle;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.util.Mth;

/** A leaf torn off by a gust. It accelerates towards the local wind, tumbles, and slides along the ground for a while. */
final class WindblownLeafParticle extends SingleQuadParticle {
	private final WindSimulator wind;
	private final float phase = this.random.nextFloat() * Mth.TWO_PI;
	private final float spin = (this.random.nextFloat() - 0.5F) * 0.55F;
	private final float sinkSpeed;
	private final float fullSize;
	private int groundTicks;

	WindblownLeafParticle(ClientLevel level, double x, double y, double z, TextureAtlasSprite sprite, WindSimulator wind, int color, float wetness) {
		super(level, x, y, z, sprite);
		this.wind = wind;
		this.setColor((color >> 16 & 255) / 255.0F, (color >> 8 & 255) / 255.0F, (color & 255) / 255.0F);
		this.fullSize = 0.055F + 0.045F * this.random.nextFloat();
		this.quadSize = this.fullSize;
		this.setSize(0.08F, 0.08F);
		this.lifetime = 120 + this.random.nextInt(100);
		// Soaked leaves are heavy.
		this.sinkSpeed = 0.035F + 0.03F * this.random.nextFloat() + 0.06F * wetness;
		this.roll = this.phase;
		this.oRoll = this.roll;
	}

	@Override
	public void tick() {
		this.xo = this.x;
		this.yo = this.y;
		this.zo = this.z;
		this.oRoll = this.roll;
		if (this.age++ >= this.lifetime || this.groundTicks > 50) {
			this.remove();
			return;
		}

		float speed = this.wind.speedAt(this.x, this.z) / 20.0F;
		float flutter = Mth.sin(this.age * 0.21F + this.phase);
		float drag = 0.09F;
		if (this.onGround) {
			this.groundTicks++;
			speed *= speed > 0.35F ? 0.45F : 0.0F;
			drag = 0.25F;
		} else {
			this.roll += this.spin * (0.5F + speed) + flutter * 0.06F;
		}

		double across = flutter * speed * 0.35F;
		this.xd += (this.wind.dirX() * speed * 0.8F - this.wind.dirZ() * across - this.xd) * drag;
		this.zd += (this.wind.dirZ() * speed * 0.8F + this.wind.dirX() * across - this.zd) * drag;
		float lift = Math.max(Mth.sin(this.age * 0.13F + this.phase * 2.0F), 0.0F) * speed * 0.16F;
		this.yd += (lift - this.sinkSpeed - this.yd) * 0.15F;
		this.move(this.xd, this.yd, this.zd);
	}

	@Override
	public float getQuadSize(float partialTick) {
		float left = Math.min(this.lifetime - this.age, 50 - this.groundTicks) - partialTick;
		return this.fullSize * Mth.clamp(left / 10.0F, 0.0F, 1.0F);
	}

	@Override
	protected Layer getLayer() {
		return Layer.OPAQUE;
	}
}
