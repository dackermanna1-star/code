package net.alicemod.client.camera;

import net.alicemod.client.ClientConfig;
import net.alicemod.entity.AliceEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** While talking, gently turns the player's view to her and closes in a little. */
public final class ConversationCamera {
	public static final ConversationCamera INSTANCE = new ConversationCamera();
	private static final float CLOSE_IN = 0.86f;
	/** Degrees to look below her face, which places it in the part of the screen the window leaves free. */
	private static final float LOWERED = 9.0f;

	private @Nullable AliceEntity subject;
	private float strength;
	private long lastFrame;

	private ConversationCamera() {
	}

	public void begin(AliceEntity alice) {
		if (this.subject != alice) {
			this.subject = alice;
			this.strength = 0.0f;
			this.lastFrame = Util.getMillis();
		}
	}

	public void end() {
		this.subject = null;
	}

	/** Called every frame while the dialogue window is open. */
	public void frame(float partialTick) {
		long now = Util.getMillis();
		float seconds = Math.min(0.1f, (now - this.lastFrame) / 1000.0f);
		this.lastFrame = now;
		LocalPlayer player = Minecraft.getInstance().player;
		if (this.subject == null || player == null || !ClientConfig.get().conversationCamera || Minecraft.getInstance().isPaused()) {
			return;
		}
		// Eases in, then follows her with a soft hand.
		this.strength = Math.min(1.0f, this.strength + seconds * 1.6f);
		Vec3 face = this.subject.getEyePosition(partialTick).subtract(player.getEyePosition(partialTick));
		double flat = Math.sqrt(face.x * face.x + face.z * face.z);
		if (flat < 0.4) {
			return;
		}
		float yaw = (float) (Mth.atan2(face.z, face.x) * Mth.RAD_TO_DEG) - 90.0f;
		float pitch = Mth.clamp((float) -(Mth.atan2(face.y, flat) * Mth.RAD_TO_DEG) + LOWERED, -70.0f, 70.0f);
		float pull = 1.0f - (float) Math.exp(-6.5f * this.strength * seconds);
		float turn = Mth.wrapDegrees(yaw - player.getYRot()) * pull;
		float tilt = (pitch - player.getXRot()) * pull;
		player.setYRot(player.getYRot() + turn);
		player.yRotO += turn;
		player.setXRot(player.getXRot() + tilt);
		player.xRotO += tilt;
	}

	/** Factor for the field of view, respecting how much of such effects the player wants. */
	public float zoom(float effectScale) {
		return this.subject != null && ClientConfig.get().conversationCamera ? Mth.lerp(effectScale, 1.0f, CLOSE_IN) : 1.0f;
	}
}
