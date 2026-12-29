package dev.stratus.client.detail;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.SingleQuadParticle;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;

/** A drop that gathers under an edge, falls and leaves a small splash. */
final class DripParticle extends SingleQuadParticle {
	private static final int GATHER_TICKS = 9;
	private static final int SPLASH_TICKS = 6;

	private final TextureAtlasSprite falling;
	private final TextureAtlasSprite splash;
	private final DropListener listener;
	private int landedAt = -1;

	DripParticle(ClientLevel level, double x, double y, double z, TextureAtlasSprite hanging, TextureAtlasSprite falling, TextureAtlasSprite splash,
			DropListener listener) {
		super(level, x, y, z, hanging);
		this.falling = falling;
		this.splash = splash;
		this.listener = listener;
		this.setColor(0.62F, 0.72F, 0.86F);
		this.alpha = 0.75F;
		this.quadSize = 0.045F + 0.03F * this.random.nextFloat();
		this.setSize(0.02F, 0.02F);
		this.lifetime = 120;
	}

	@Override
	public void tick() {
		this.xo = this.x;
		this.yo = this.y;
		this.zo = this.z;
		if (this.age++ >= this.lifetime || this.landedAt >= 0 && this.age - this.landedAt > SPLASH_TICKS) {
			this.remove();
			return;
		}

		if (this.age < GATHER_TICKS || this.landedAt >= 0) {
			return;
		}

		if (this.age == GATHER_TICKS) {
			this.setSprite(this.falling);
		}

		this.yd = this.yd * 0.98 - 0.06;
		this.move(this.xd, this.yd, this.zd);
		if (this.onGround) {
			this.landedAt = this.age;
			this.setSprite(this.splash);
			this.setPos(this.x, this.y + 0.03, this.z);
			this.xo = this.x;
			this.yo = this.y;
			this.zo = this.z;
			this.listener.onDrop(this.x, this.y, this.z);
		} else if (!this.level.getFluidState(net.minecraft.core.BlockPos.containing(this.x, this.y, this.z)).isEmpty()) {
			this.listener.onDrop(this.x, this.y, this.z);
			this.remove();
		}
	}

	@Override
	protected Layer getLayer() {
		return Layer.TRANSLUCENT;
	}

	@FunctionalInterface
	interface DropListener {
		void onDrop(double x, double y, double z);
	}
}
