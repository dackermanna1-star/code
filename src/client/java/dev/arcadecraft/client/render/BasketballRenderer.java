package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.client.display.Displays;
import dev.arcadecraft.client.display.HoopsDisplay;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.HoopsSim;
import java.util.EnumMap;
import java.util.Map;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import org.joml.Quaternionf;

public final class BasketballRenderer extends MachineRenderer<BasketballBlockEntity> {
	private static final int RIM_COLOR = 0xFFFF5A1C;
	private static final int FIRE_COLOR = 0xFFFFC23C;
	private static final int GUIDE_DOTS = 9;
	/** Balls waiting in the tray of an unused machine. */
	private final Map<Difficulty, HoopsSim> resting = new EnumMap<>(Difficulty.class);

	public BasketballRenderer(BlockEntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	protected void compose(BasketballBlockEntity machine, Scene scene, float partialTick, float time, boolean detail) {
		SessionView view = machine.view();
		boolean playing = view != null;
		HoopsSim sim = playing ? (HoopsSim) view.sim() : resting.computeIfAbsent(machine.difficulty(), HoopsSim::new);
		PoseStack pose = scene.pose();

		scene.partAt(MachineModels.BACKBOARD, sim.hoopX(), HoopsSim.HOOP_Y, 0);
		pose.pushPose();
		pose.translate(sim.hoopX(), HoopsSim.HOOP_Y, HoopsSim.HOOP_Z);
		boolean fire = playing && sim.onFire();
		scene.rim(sim.rimRadius(), HoopsSim.RIM_TUBE, fire ? FIRE_COLOR : RIM_COLOR);
		scene.net(sim.rimRadius(), 4.6F, sim.netShake(), time * 14);
		pose.popPose();

		for (HoopsSim.Ball ball : sim.balls()) {
			boolean held = sim.isHeld(ball);
			pose.pushPose();
			pose.translate(held ? sim.handX() : ball.x(), held ? sim.handY() : ball.y(), held ? sim.handZ() : ball.z());
			pose.mulPose(new Quaternionf(ball.qx(), ball.qy(), ball.qz(), ball.qw()));
			scene.ball(HoopsSim.BALL_RADIUS);
			pose.popPose();
		}
		if (playing && view.local() && view.result() == null && sim.isHolding()) {
			guide(scene, sim, time);
		}

		HoopsDisplay display = Displays.get(machine, HoopsDisplay.class, HoopsDisplay::new);
		if (detail) {
			display.refresh(machine);
		}
		scene.screen(display.renderType(), 1.25F, 43.15F, 14.75F, 47.65F, 2.66F);
		if (detail) {
			scene.chaser(0.9F, 15.1F, 47.2F, 47.46F, 14, time * (fire ? 4 : 1.2F), fire ? 0xFFFF8A2C : 0xFFFFE0A0);
		}
	}

	/** Dots along the first part of the throwing arc; the player still has to time the power. */
	private static void guide(Scene scene, HoopsSim sim, float time) {
		PoseStack pose = scene.pose();
		for (int i = 1; i <= GUIDE_DOTS; i++) {
			float[] point = sim.aimPoint((i + time * 3 % 1) * 2.6F);
			float size = 0.55F - i * 0.035F;
			pose.pushPose();
			pose.translate(point[0], point[1], point[2]);
			scene.lamp(-size, -size, size, size, 0, 0xC0FFF4C0);
			pose.popPose();
		}
	}
}
