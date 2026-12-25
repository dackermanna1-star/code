package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.arcadecraft.block.entity.RedemptionBlockEntity;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.client.display.RedemptionDisplay;
import java.util.List;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.world.item.ItemStack;

public final class RedemptionRenderer extends MachineRenderer<RedemptionBlockEntity> {
	private static final float[] SHELF_Y = {22.15F, 16.15F, 10};
	private static final float PRIZE_SIZE = 5.2F;

	public RedemptionRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	protected void compose(RedemptionBlockEntity machine, Scene scene, float partialTick, float time, boolean detail) {
		PoseStack pose = scene.pose();
		List<ItemStack> prizes = machine.display();
		for (int i = 0; i < prizes.size() && i < RedemptionBlockEntity.SHELF_SLOTS; i++) {
			pose.pushPose();
			pose.translate(4 + i % 3 * 5.9F, SHELF_Y[i / 3] + PRIZE_SIZE / 2 + 0.05F, 8);
			pose.mulPose(Axis.YP.rotationDegrees((time * 40 + i * 70) % 360));
			scene.item(items, prizes.get(i), machine.getLevel(), PRIZE_SIZE, i);
			pose.popPose();
		}

		RedemptionDisplay display = Displays.get(machine, RedemptionDisplay.class, RedemptionDisplay::new);
		if (detail) {
			display.refresh(machine);
		}
		scene.screen(display.renderType(), 20.7F, 18.5F, 29.6F, 26.5F, 15.06F);
		if (!detail) {
			return;
		}
		scene.chaser(1.2F, 30.8F, 28.45F, 15.86F, 28, time * 1.3F, 0xFFFFF0B0);
		scene.chaser(1.2F, 30.8F, 31.55F, 15.86F, 28, -time * 1.3F, 0xFFFFF0B0);
		if (machine.feedTimer() > 0) {
			// Tickets are pulled up into the intake.
			float left = Math.max(0, machine.feedTimer() - partialTick) / 30F;
			int count = Math.min(6, 1 + machine.fedTickets() / 4);
			float length = count * 2 * left;
			for (float y = 0; y < length; y += 2) {
				scene.partAt(MachineModels.TICKET, 25.15F, 14.5F - y + (length % 2) - 2, 15.5F);
			}
		} else {
			// Arrow lamps invite the player to insert tickets.
			int step = (int) (time * 4) % 4;
			for (int i = 0; i < 3; i++) {
				int color = i == step ? 0xFFFFF08A : 0xFF6A5A20;
				scene.lamp(21.3F + i * 0.55F, 14.2F, 21.65F + i * 0.55F, 14.6F, 15.46F, color);
				scene.lamp(28.65F - i * 0.55F, 14.2F, 29 - i * 0.55F, 14.6F, 15.46F, color);
			}
		}
		if (machine.prizeTimer() > 0 && machine.prizeTimer() / 5 % 2 == 0) {
			scene.lamp(21.3F, 4.9F, 29, 9.2F, 15.26F, 0xFFFFE86A);
		}
	}
}
