package dev.crumplezone.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.net.CarStatus;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.ArrayList;
import java.util.List;

/** A soft blob in the outline of the vehicle, draped over whatever blocks are underneath. */
final class CarShadow {
	private static final float BLUR = 0.28f;
	private static final float REACH = 3.5f;

	private record Tile(float x, float y, float z, int argb) {
	}

	private CarShadow() {
	}

	static void submit(ClientCar car, PoseStack poses, SubmitNodeCollector out) {
		double[] p = car.pose();
		// The longest horizontal axis of the car gives the shadow its direction, even when it lies on its side.
		double fx = p[9];
		double fz = p[11];
		if (fx * fx + fz * fz < 0.3) {
			fx = p[6];
			fz = p[8];
		}
		double n = Math.sqrt(fx * fx + fz * fz) + 1e-9;
		float ax = (float) (fx / n);
		float az = (float) (fz / n);
		float r0 = Float.MAX_VALUE;
		float r1 = -Float.MAX_VALUE;
		float f0 = Float.MAX_VALUE;
		float f1 = -Float.MAX_VALUE;
		float low = Float.MAX_VALUE;
		for (int i = 0; i < car.x.length; i++) {
			if (!car.nodeOn[i]) {
				continue;
			}
			float x = (float) (p[3] * car.x[i] + p[6] * car.y[i] + p[9] * car.z[i]);
			float y = (float) (p[4] * car.x[i] + p[7] * car.y[i] + p[10] * car.z[i]);
			float z = (float) (p[5] * car.x[i] + p[8] * car.y[i] + p[11] * car.z[i]);
			float f = x * ax + z * az;
			float r = x * az - z * ax;
			r0 = Math.min(r0, r);
			r1 = Math.max(r1, r);
			f0 = Math.min(f0, f);
			f1 = Math.max(f1, f);
			low = Math.min(low, y);
		}
		for (int w = 0; w < car.lattice.wheels.length; w++) {
			if (car.status().wheel(w, CarStatus.PRESENT) && car.nodeOn[car.lattice.wheels[w].hub]) {
				int h = car.lattice.wheels[w].hub;
				low = Math.min(low, (float) (p[4] * car.x[h] + p[7] * car.y[h] + p[10] * car.z[h] - car.lattice.wheels[w].radius));
			}
		}
		if (r0 > r1) {
			return;
		}
		r0 -= BLUR;
		r1 += BLUR;
		f0 -= BLUR;
		f1 += BLUR;
		float cr = (r0 + r1) / 2;
		float cf = (f0 + f1) / 2;
		float cx = ax * cf + az * cr;
		float cz = az * cf - ax * cr;
		float hw = Math.abs(ax) * (f1 - f0) / 2 + Math.abs(az) * (r1 - r0) / 2;
		float hd = Math.abs(az) * (f1 - f0) / 2 + Math.abs(ax) * (r1 - r0) / 2;
		Level level = car.entity.level();
		List<Tile> tiles = new ArrayList<>();
		BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
		int top = Mth.floor(p[1] + low + 0.6);
		for (int bx = Mth.floor(p[0] + cx - hw); bx <= Mth.floor(p[0] + cx + hw); bx++) {
			for (int bz = Mth.floor(p[2] + cz - hd); bz <= Mth.floor(p[2] + cz + hd); bz++) {
				for (int by = top; by > top - REACH - 1; by--) {
					at.set(bx, by, bz);
					BlockState s = level.getBlockState(at);
					if (s.isAir() || s.getCollisionShape(level, at).isEmpty()) {
						continue;
					}
					VoxelShape shape = s.getShape(level, at);
					if (shape.isEmpty()) {
						continue;
					}
					double y = by + shape.bounds().maxY;
					float drop = (float) (p[1] + low - y);
					at.setY(by + 1);
					float sky = Math.max(level.getBrightness(LightLayer.SKY, at), level.getBrightness(LightLayer.BLOCK, at)) / 15f;
					float k = 0.62f * Mth.clamp(1 - Math.max(0, drop) / REACH, 0, 1) * (0.25f + 0.75f * sky);
					if (k > 0.02f && drop > -1) {
						tiles.add(new Tile((float) (bx - p[0]), (float) (y - p[1]) + 0.004f, (float) (bz - p[2]), (int) (k * 255) << 24));
					}
					break;
				}
			}
		}
		if (tiles.isEmpty()) {
			return;
		}
		float u0 = r0;
		float us = 1 / (r1 - r0);
		float v0 = f0;
		float vs = 1 / (f1 - f0);
		out.submitCustomGeometry(poses, RenderTypes.entityShadow(CarRenderTypes.SHADOW), (pose, v) -> {
			for (Tile t : tiles) {
				for (int k = 0; k < 4; k++) {
					float x = t.x + (k >= 2 ? 1 : 0);
					float z = t.z + (k == 1 || k == 2 ? 1 : 0);
					v.addVertex(pose, x, t.y, z).setColor(t.argb).setUv((x * az - z * ax - u0) * us, (x * ax + z * az - v0) * vs).setOverlay(OverlayTexture.NO_OVERLAY).setLight(0xF000F0).setNormal(pose, 0, 1, 0);
				}
			}
		});
	}
}
