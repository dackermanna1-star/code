package dev.fullstop.client.vfx;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.fullstop.Config;
import dev.fullstop.Net;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;

/** The actual blocks that were hit, thrown, tumbling and bouncing. */
public final class DebrisField {
	private static final int LIMIT = 900;
	private static final List<Chunk> LIVE = new ArrayList<>();

	private static final class Chunk {
		BlockState state;
		double x, y, z;
		float vx, vy, vz, size, age, life;
		float ax, ay, az, angle, spin;
		/** Hovers and drifts upward instead of falling until this age. */
		float float_;
		boolean resting;
	}

	private DebrisField() {
	}

	public static void clear() {
		LIVE.clear();
	}

	public static void receive(Net.Debris d) {
		RandomSource r = Vfx.RANDOM;
		int n = d.states().length;
		boolean upward = d.dir().y > 0.9;
		for (int i = 0; i < n; i++) {
			BlockState s = Block.stateById(d.states()[i]);
			Vec3 at = Vec3.atCenterOf(BlockPos.of(d.at()[i]));
			Vec3 out = at.subtract(d.origin());
			Vec3 radial = out.subtract(d.dir().scale(out.dot(d.dir())));
			radial = radial.lengthSqr() < 1e-4 ? Vec3.ZERO : radial.normalize();
			for (int k = 0; k < (Config.get().effectDensity > 1.2F ? 2 : 1); k++) {
				Vec3 v = upward
					? new Vec3(radial.x * (0.25 + r.nextFloat() * 0.5), 0.7 + r.nextFloat() * 1.0, radial.z * (0.25 + r.nextFloat() * 0.5))
					: d.dir().scale(0.35 + r.nextFloat() * 1.1).add(radial.scale(0.2 + r.nextFloat() * 0.5)).add(0, 0.25 + r.nextFloat() * 0.5, 0);
				spawn(s, at, v.scale(d.power()), 0.3F + r.nextFloat() * 0.65F, 50 + r.nextInt(50), 0);
			}
		}
	}

	static void spawn(BlockState s, Vec3 at, Vec3 v, float size, float life, float hover) {
		if (LIVE.size() >= LIMIT * Config.get().effectDensity || s.getRenderShape() != RenderShape.MODEL) return;
		Chunk c = new Chunk();
		RandomSource r = Vfx.RANDOM;
		c.state = s;
		c.x = at.x;
		c.y = at.y;
		c.z = at.z;
		c.vx = (float) v.x;
		c.vy = (float) v.y;
		c.vz = (float) v.z;
		c.size = size;
		c.life = life;
		c.float_ = hover;
		Vec3 axis = new Vec3(r.nextGaussian(), r.nextGaussian(), r.nextGaussian()).normalize();
		c.ax = (float) axis.x;
		c.ay = (float) axis.y;
		c.az = (float) axis.z;
		c.angle = r.nextFloat() * 6;
		c.spin = (r.nextFloat() - 0.5F) * (hover > 0 ? 0.12F : 0.9F);
		LIVE.add(c);
	}

	/** Pebbles that lift off the ground around someone gathering far too much power. */
	public static void levitate(ClientLevel level, Vec3 around, float radius, float hold) {
		double a = Vfx.RANDOM.nextDouble() * Math.PI * 2, d = Math.sqrt(Vfx.RANDOM.nextDouble()) * radius;
		BlockPos.MutableBlockPos p = BlockPos.containing(around.x + Math.cos(a) * d, around.y + 1, around.z + Math.sin(a) * d).mutable();
		for (int i = 0; i < 5; i++, p.move(0, -1, 0)) {
			BlockState s = level.getBlockState(p);
			if (s.isCollisionShapeFullBlock(level, p)) {
				spawn(s, new Vec3(p.getX() + Vfx.RANDOM.nextDouble(), p.getY() + 1.1, p.getZ() + Vfx.RANDOM.nextDouble()),
					new Vec3(0, 0.03 + Vfx.RANDOM.nextFloat() * 0.07, 0), 0.08F + Vfx.RANDOM.nextFloat() * 0.2F, hold + 40, hold);
				return;
			}
		}
	}

	/** Whatever is hovering gets thrown. */
	public static void scatter(Vec3 from, float force) {
		for (Chunk c : LIVE) {
			if (c.float_ <= c.age) continue;
			c.float_ = 0;
			Vec3 d = new Vec3(c.x, c.y, c.z).subtract(from);
			Vec3 v = d.normalize().scale(force / (1 + d.length() * 0.15)).add(0, 0.2, 0);
			c.vx += (float) v.x;
			c.vy += (float) v.y;
			c.vz += (float) v.z;
			c.spin *= 6;
		}
	}

	static void advance(float dt) {
		ClientLevel level = Minecraft.getInstance().level;
		if (level == null || LIVE.isEmpty()) return;
		BlockPos.MutableBlockPos p = new BlockPos.MutableBlockPos();
		LIVE.removeIf(c -> {
			if (Pause.holds(new Vec3(c.x, c.y, c.z))) return false;
			c.age += dt;
			if (c.age >= c.life) return true;
			if (c.resting) return false;
			if (c.age < c.float_) {
				c.x += c.vx * dt;
				c.y += c.vy * dt * (1 - 0.6F * c.age / c.float_);
				c.z += c.vz * dt;
				c.angle += c.spin * dt;
				return false;
			}
			c.vy -= 0.075F * dt;
			float drag = (float) Math.pow(0.985, dt);
			c.vx *= drag;
			c.vy *= drag;
			c.vz *= drag;
			float h = c.size * 0.4F;
			if (solid(level, p, c.x, c.y + c.vy * dt - h, c.z)) {
				if (Math.abs(c.vy) < 0.12F && c.age > 6) {
					c.resting = true;
					c.y = p.getY() + 1 + h;
				}
				c.vy = -c.vy * 0.38F;
				c.vx *= 0.68F;
				c.vz *= 0.68F;
				c.spin *= 0.6F;
			}
			if (solid(level, p, c.x + c.vx * dt, c.y, c.z)) c.vx *= -0.4F;
			if (solid(level, p, c.x, c.y, c.z + c.vz * dt)) c.vz *= -0.4F;
			c.x += c.vx * dt;
			c.y += c.vy * dt;
			c.z += c.vz * dt;
			c.angle += c.spin * dt;
			return false;
		});
	}

	private static boolean solid(ClientLevel level, BlockPos.MutableBlockPos p, double x, double y, double z) {
		p.set(Mth.floor(x), Mth.floor(y), Mth.floor(z));
		return level.getBlockState(p).isCollisionShapeFullBlock(level, p);
	}

	public static void render(WorldRenderContext ctx) {
		ClientLevel level = Minecraft.getInstance().level;
		if (level == null || LIVE.isEmpty()) return;
		Vec3 eye = Minecraft.getInstance().gameRenderer.getMainCamera().position();
		PoseStack pose = new PoseStack();
		Quaternionf q = new Quaternionf();
		for (Chunk c : LIVE) {
			float s = c.size * Mth.clamp((c.life - c.age) / 12, 0, 1);
			if (s < 0.02F) continue;
			pose.pushPose();
			pose.translate(c.x - eye.x, c.y - eye.y, c.z - eye.z);
			pose.mulPose(q.rotationAxis(c.angle, c.ax, c.ay, c.az));
			pose.scale(s, s, s);
			pose.translate(-0.5F, -0.5F, -0.5F);
			ctx.commandQueue().submitBlock(pose, c.state, LevelRenderer.getLightColor(level, BlockPos.containing(c.x, c.y + 0.4, c.z)), OverlayTexture.NO_OVERLAY, 0);
			pose.popPose();
		}
	}
}
