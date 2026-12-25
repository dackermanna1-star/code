package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.client.display.CabinetDisplay;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.sim.SimInput;
import net.fabricmc.fabric.api.client.model.loading.v1.ExtraModelKey;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;

public final class CabinetRenderer extends MachineRenderer<CabinetBlockEntity> {
	public CabinetRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	protected void compose(CabinetBlockEntity machine, Scene scene, float partialTick, float time, boolean detail) {
		CabinetDisplay display = Displays.get(machine, CabinetDisplay.class, CabinetDisplay::new);
		if (detail) {
			display.refresh(machine);
		}
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(8, 14, 12.4F);
		pose.mulPose(Axis.XP.rotationDegrees(-10));
		scene.screen(display.renderType(), -6, 1.15F, 6, 10.15F, 0.06F);
		pose.popPose();
		if (!detail) {
			return;
		}
		int input = display.controls(machine);
		joystick(scene, 4.7F, 14, 14.4F, 0.66F, input);
		button(scene, MachineModels.BUTTON_RED, 9.1F, 14.3F, SimInput.held(input, SimInput.A));
		button(scene, MachineModels.BUTTON_YELLOW, 11.3F, 14, SimInput.held(input, SimInput.B));
		button(scene, MachineModels.BUTTON_BLUE, 13.5F, 14, false);
		scene.chaser(1.6F, 14.4F, 26.4F, 14.06F, 12, time * 1.4F, 0xFFFFE08A);
		scene.chaser(1.6F, 14.4F, 30.6F, 14.06F, 12, -time * 1.4F, 0xFFFFE08A);
		// Coin slot lamps blink while the machine waits for a player.
		int lamp = (time * 1.5F) % 1 < 0.5F ? 0xFFFF6A4A : 0xFF6A1C10;
		scene.lamp(4.9F, 7.0F, 5.3F, 8.0F, 14.56F, lamp);
		scene.lamp(8.7F, 7.0F, 9.1F, 8.0F, 14.56F, lamp);
	}

	static void joystick(Scene scene, float x, float y, float z, float scale, int input) {
		float tiltX = (SimInput.held(input, SimInput.DOWN) ? 18 : 0) - (SimInput.held(input, SimInput.UP) ? 18 : 0);
		float tiltZ = (SimInput.held(input, SimInput.LEFT) ? 18 : 0) - (SimInput.held(input, SimInput.RIGHT) ? 18 : 0);
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(x, y, z);
		pose.mulPose(Axis.XP.rotationDegrees(tiltX));
		pose.mulPose(Axis.ZP.rotationDegrees(tiltZ));
		pose.scale(scale, scale, scale);
		scene.part(MachineModels.JOYSTICK);
		pose.popPose();
	}

	private static void button(Scene scene, ExtraModelKey<BlockStateModel> model, float x, float z, boolean pressed) {
		scene.partAt(model, x, pressed ? 13.55F : 14, z);
	}
}
