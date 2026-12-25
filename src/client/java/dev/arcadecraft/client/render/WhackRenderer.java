package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.client.display.WhackDisplay;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.WhackSim;
import net.fabricmc.fabric.api.client.model.loading.v1.ExtraModelKey;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.util.Mth;

public final class WhackRenderer extends MachineRenderer<WhackBlockEntity> {
	private static final float FIELD_Y = 14;
	/** Distance a mole sinks to be completely out of sight. */
	private static final float TRAVEL = 6.4F;

	public WhackRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	protected void compose(WhackBlockEntity machine, Scene scene, float partialTick, float time, boolean detail) {
		SessionView view = machine.view();
		if (view != null && view.result() == null) {
			WhackSim sim = (WhackSim) view.sim();
			for (WhackSim.Mole mole : sim.moles()) {
				mole(scene, mole, time);
			}
			mallet(scene, sim.cursorX(), sim.cursorZ(), sim.swingAmount(), sim.stunned(), time);
		} else {
			idle(scene, time);
		}
		WhackDisplay display = Displays.get(machine, WhackDisplay.class, WhackDisplay::new);
		if (detail) {
			display.refresh(machine);
		}
		scene.screen(display.renderType(), 5.5F, 17.5F, 26.5F, 24.5F, 4.66F);
		if (detail) {
			scene.chaser(0.8F, 31.2F, 26.5F, 5.06F, 28, time * 1.6F, 0xFFFFF0A0);
			scene.chaser(0.8F, 31.2F, 31.5F, 5.06F, 28, -time * 1.6F, 0xFFFFF0A0);
		}
	}

	/** Attract mode: one mole at a time peeks out while the mallet rests on the field. */
	private static void idle(Scene scene, float time) {
		float cycle = time / 2.4F;
		int hole = Mth.floor(cycle) * 3 % WhackSim.HOLES;
		float phase = Mth.frac(cycle);
		float height = Mth.clamp(Math.min(phase, 0.8F - phase) * 7, 0, 0.8F);
		if (height > 0) {
			PoseStack pose = scene.pose();
			pose.pushPose();
			pose.translate(WhackSim.HOLE_X[hole], FIELD_Y + (height - 1) * TRAVEL, WhackSim.HOLE_Z[hole]);
			pose.mulPose(Axis.YP.rotationDegrees(Mth.sin(time * 3) * 25));
			scene.part(MachineModels.MOLE);
			pose.popPose();
		}
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(24, FIELD_Y + 2.4F, 14.6F);
		pose.mulPose(Axis.YP.rotationDegrees(58));
		pose.mulPose(Axis.ZP.rotationDegrees(90));
		scene.part(MachineModels.MALLET);
		pose.popPose();
	}

	private static void mole(Scene scene, WhackSim.Mole mole, float time) {
		float height = mole.height();
		if (height <= 0.02F) {
			return;
		}
		ExtraModelKey<BlockStateModel> model = switch (mole.type()) {
			case GOLD -> mole.bonked() ? MachineModels.MOLE_GOLD_DAZED : MachineModels.MOLE_GOLD;
			case CREEPER -> MachineModels.CREEPER;
			default -> mole.bonked() ? MachineModels.MOLE_DAZED : MachineModels.MOLE;
		};
		float squash = mole.squash();
		float stretch = 1 + (1 - squash) * 0.35F;
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(WhackSim.HOLE_X[mole.hole()], FIELD_Y + (height - 1) * TRAVEL, WhackSim.HOLE_Z[mole.hole()]);
		if (!mole.bonked()) {
			pose.mulPose(Axis.YP.rotationDegrees(Mth.sin(time * 5 + mole.hole() * 2.1F) * 12));
		}
		pose.scale(stretch, squash, stretch);
		scene.part(model);
		if (mole.armored()) {
			scene.part(MachineModels.HELMET);
		}
		pose.popPose();
	}

	private static void mallet(Scene scene, float x, float z, float swing, boolean stunned, float time) {
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(x, FIELD_Y + Mth.lerp(swing, 8, 5.2F), z + 9);
		if (stunned) {
			pose.mulPose(Axis.ZP.rotationDegrees(Mth.sin(time * 40) * 9));
		}
		pose.mulPose(Axis.XP.rotationDegrees(Mth.lerp(swing, 42, 0)));
		scene.part(MachineModels.MALLET);
		pose.popPose();
		// Landing spot, so depth is readable from the player's angle.
		pose.pushPose();
		pose.translate(x, FIELD_Y + 0.08F, z);
		pose.mulPose(Axis.XP.rotationDegrees(-90));
		int color = stunned ? 0x90FF4030 : 0x60000000;
		scene.lamp(-1.7F, -1.7F, 1.7F, 1.7F, 0, color);
		pose.popPose();
	}
}
