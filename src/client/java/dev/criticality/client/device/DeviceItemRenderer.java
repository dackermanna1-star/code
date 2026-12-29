package dev.criticality.client.device;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.criticality.block.DeviceBody;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.registry.ModBlocks;
import java.util.function.Consumer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.special.NoDataSpecialModelRenderer;
import net.minecraft.client.renderer.special.SpecialModelRenderer;
import net.minecraft.world.item.ItemDisplayContext;
import org.joml.Vector3f;
import org.joml.Vector3fc;

/** Draws a device as an item, scaled so that every casing fills one block. Placed with {@code criticality:device} in item models. */
public final class DeviceItemRenderer implements NoDataSpecialModelRenderer {
	private final DeviceBody body;
	private final float scale;

	private DeviceItemRenderer(DeviceBody body) {
		this.body = body;
		float width = body.radius() * 2.0F;
		// Slender casings may stick out a little, otherwise they would look tiny next to the round ones.
		scale = body.upright() ? 1.0F / Math.max(body.length(), width * 1.25F) : 1.28F / Math.max(body.length(), width * 2.1F);
	}

	private void place(PoseStack pose) {
		pose.translate(0.5F, 0.5F, 0.5F);
		pose.scale(scale, scale, scale);
		pose.mulPose(Axis.YP.rotationDegrees(90.0F));
		pose.translate(0.0F, body.upright() ? -body.length() * 0.5F : 0.0F, 0.0F);
	}

	@Override
	public void submit(ItemDisplayContext context, PoseStack pose, SubmitNodeCollector collector, int light, int overlay, boolean foil, int outline) {
		pose.pushPose();
		place(pose);
		boolean small = context == ItemDisplayContext.GROUND || context == ItemDisplayContext.FIXED;
		DeviceModels.submit(body, pose, collector, light, overlay, body.upright(), small ? Double.MAX_VALUE : 0.0);
		pose.popPose();
	}

	@Override
	public void getExtents(Consumer<Vector3fc> consumer) {
		PoseStack pose = new PoseStack();
		place(pose);
		float r = body.radius();
		float half = body.length() * 0.5F;
		for (int i = 0; i < 8; i++) {
			float x = (i & 1) == 0 ? -r : r;
			float a = (i & 2) == 0 ? -1.0F : 1.0F;
			float b = (i & 4) == 0 ? -1.0F : 1.0F;
			float y = body.upright() ? (a + 1.0F) * half : a * r;
			float z = body.upright() ? b * r : b * half;
			consumer.accept(pose.last().pose().transformPosition(x, y, z, new Vector3f()));
		}
	}

	public record Unbaked(String device) implements SpecialModelRenderer.Unbaked {
		public static final MapCodec<Unbaked> MAP_CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
				Codec.STRING.fieldOf("device").forGetter(Unbaked::device)
		).apply(i, Unbaked::new));

		@Override
		public SpecialModelRenderer<?> bake(SpecialModelRenderer.BakingContext context) {
			for (NuclearDeviceBlock block : ModBlocks.DEVICES) {
				if (block.body().model().equals(device)) {
					return new DeviceItemRenderer(block.body());
				}
			}
			return null;
		}

		@Override
		public MapCodec<Unbaked> type() {
			return MAP_CODEC;
		}
	}
}
