package net.alicemod.client.ui;

import net.alicemod.client.render.AliceRenderState;
import net.alicemod.entity.AliceEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Her actual face, live: the same model, expression and glance as in the world, seen from the front. */
final class Portrait {
	private Portrait() {
	}

	/** @param rise 0 to 1, how far she has come up from behind the lower edge */
	static void draw(GuiGraphics graphics, AliceEntity alice, float partialTick, int x, int y, int width, int height, float rise) {
		if (!(Minecraft.getInstance().getEntityRenderDispatcher().getRenderer(alice).createRenderState(alice, partialTick) instanceof AliceRenderState state)) {
			return;
		}
		state.lightCoords = 0xF000F0;
		state.shadowPieces.clear();
		state.outlineColor = 0;
		state.nameTag = null;
		state.heldItem.clear();
		state.hasRedOverlay = false;
		state.bodyRot = 180.0f + 14.0f;
		state.yRot = 0.0f;
		state.xRot = 0.0f;
		state.distanceToCameraSq = 1.0;
		float scale = height * 1.02f;
		Quaternionf upright = new Quaternionf().rotateZ((float) Math.PI).rotateX(-0.06f);
		Vector3f shift = new Vector3f(0.0f, 1.42f + (1.0f - rise) * 0.9f, 0.0f);
		graphics.submitEntityRenderState(state, scale, shift, upright, null, x, y, x + width, y + height);
	}
}
