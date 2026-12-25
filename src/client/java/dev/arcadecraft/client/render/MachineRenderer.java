package dev.arcadecraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.client.game.ClientSessions;
import dev.arcadecraft.client.game.Popup;
import dev.arcadecraft.machine.MachineLayout;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.client.renderer.item.ItemModelResolver;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Shared behaviour of all machine renderers: lighting, culling, tickets and floating score text. */
public abstract class MachineRenderer<T extends MachineBlockEntity> implements BlockEntityRenderer<T, MachineRenderState> {
	/** Beyond this distance screens freeze and small details are skipped. */
	private static final double DETAIL_DISTANCE = 32;
	private static final int MIN_BLOCK_LIGHT = 9;
	private static final int TICKET_PIXELS = 2;
	private static final int MAX_VISIBLE_TICKETS = 60;

	protected final ItemModelResolver items;

	protected MachineRenderer(BlockEntityRendererProvider.Context context) {
		items = context.itemModelResolver();
	}

	/**
	 * Describes the machine's moving parts.
	 *
	 * @param time   seconds for idle animations; continuous, wraps after an hour
	 * @param detail false when the viewer is too far away to notice small things
	 */
	protected abstract void compose(T machine, Scene scene, float partialTick, float time, boolean detail);

	@Override
	public final MachineRenderState createRenderState() {
		return new MachineRenderState();
	}

	@Override
	public final void extractRenderState(T machine, MachineRenderState state, float partialTick, Vec3 camera, ModelFeatureRenderer.@Nullable CrumblingOverlay crumbling) {
		BlockEntityRenderer.super.extractRenderState(machine, state, partialTick, camera, crumbling);
		Scene scene = state.scene;
		scene.begin(machine.facing(), light(machine));
		float time = (Util.getMillis() + machine.getBlockPos().hashCode() * 137L & 0xFFFFFFFL) % 3_600_000L / 1000F;
		boolean detail = Vec3.atCenterOf(machine.getBlockPos()).closerThan(camera, DETAIL_DISTANCE);
		if (machine instanceof GameMachineBlockEntity game) {
			ClientSessions.watch(game);
			if (detail) {
				tickets(game, scene, partialTick);
				popups(game, scene);
			}
		}
		compose(machine, scene, partialTick, time, detail);
	}

	@Override
	public final void submit(MachineRenderState state, PoseStack pose, SubmitNodeCollector collector, CameraRenderState camera) {
		state.scene.submit(pose, collector, camera);
	}

	/** Brightest light around the machine; its own lamps guarantee a minimum. */
	private int light(T machine) {
		MachineLayout layout = machine.layout();
		int block = MIN_BLOCK_LIGHT;
		int sky = 0;
		for (int part = 0; part < layout.size(); part++) {
			BlockPos pos = layout.partPos(machine.getBlockPos(), machine.facing(), part);
			int light = LevelRenderer.getLightColor(machine.getLevel(), pos);
			block = Math.max(block, LightTexture.block(light));
			sky = Math.max(sky, LightTexture.sky(light));
		}
		return LightTexture.pack(block, sky);
	}

	/** Machines span several blocks, so they are not tied to the visibility of the controller's chunk section. */
	@Override
	public boolean shouldRenderOffScreen() {
		return true;
	}

	@Override
	public boolean shouldRender(T machine, Vec3 cameraPosition) {
		if (machine.isRemoved() || !BlockEntityRenderer.super.shouldRender(machine, cameraPosition)) {
			return false;
		}
		// Skip machines entirely behind the camera.
		Camera camera = Minecraft.getInstance().gameRenderer.getMainCamera();
		AABB bounds = machine.layout().bounds(machine.getBlockPos(), machine.facing());
		Vec3 toCenter = bounds.getCenter().subtract(cameraPosition);
		double radius = bounds.getSize() * 1.5;
		return toCenter.dot(new Vec3(camera.forwardVector())) > -radius;
	}

	/** The printed ticket strip: hangs from the slot, then folds into a pile on the floor. */
	private static void tickets(GameMachineBlockEntity machine, Scene scene, float partialTick) {
		int printed = Math.min(machine.printedTickets(), MAX_VISIBLE_TICKETS);
		if (printed <= 0) {
			return;
		}
		double[] slot = machine.ticketSlot();
		float top = (float) slot[1];
		int hanging = Mth.floor(top / TICKET_PIXELS);
		PoseStack pose = scene.pose();
		pose.pushPose();
		pose.translate(slot[0], 0, slot[2]);
		for (int i = 0; i < printed; i++) {
			pose.pushPose();
			if (i < hanging) {
				float sway = Mth.sin((machine.age() + partialTick) * 0.25F) * 0.6F * i / hanging;
				pose.translate(0, top - i * TICKET_PIXELS, 0.1F);
				pose.mulPose(Axis.XP.rotationDegrees(-sway * 4));
			} else {
				int fold = i - hanging;
				boolean back = (fold & 1) == 1;
				pose.translate(Mth.sin(fold * 2.4F) * 0.25F, 0.1F + fold * 0.12F, back ? TICKET_PIXELS + 0.6F : 0.6F);
				pose.mulPose(Axis.XP.rotationDegrees(back ? 86 : -86));
			}
			scene.part(MachineModels.TICKET);
			pose.popPose();
		}
		pose.popPose();
	}

	private static void popups(GameMachineBlockEntity machine, Scene scene) {
		long now = Util.getMillis();
		for (Popup popup : ClientSessions.popups(machine)) {
			float age = popup.age(now);
			if (age >= 1) {
				continue;
			}
			float pop = Math.min(1, age * 8);
			int alpha = (int) (255 * Math.min(1, (1 - age) * 3));
			PoseStack pose = scene.pose();
			pose.pushPose();
			pose.translate(popup.x(), popup.y() + age * 4, popup.z());
			scene.billboard(popup.text(), 2.6F * (0.5F + 0.5F * pop), popup.color() & 0xFFFFFF | Math.max(8, alpha) << 24);
			pose.popPose();
		}
	}
}
