package dev.crumplezone.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.config.Config;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.net.CarActionPayload;
import dev.crumplezone.net.CarActionPayload.Action;
import dev.crumplezone.net.CarInputPayload;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import org.lwjgl.glfw.GLFW;
import org.lwjgl.glfw.GLFWGamepadState;
import org.lwjgl.system.MemoryStack;

/** Turns keys and gamepad sticks into driving. */
final class CarControls {
	private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(CrumpleZone.id("driving"));
	private static final KeyMapping[] ACTIONS = new KeyMapping[Action.values().length];
	static final KeyMapping HORN = key("horn", InputConstants.KEY_G);
	static final KeyMapping LOOK_BACK = key("look_back", InputConstants.KEY_V);

	private static CarInputPayload sent;
	private static int sinceSent;
	private static byte[] padButtons = new byte[15];

	static {
		action(Action.RECOVER, "recover", InputConstants.KEY_R);
		action(Action.LIGHTS, "lights", InputConstants.KEY_H);
		action(Action.LEFT, "left", InputConstants.KEY_COMMA);
		action(Action.RIGHT, "right", InputConstants.KEY_PERIOD);
		action(Action.HAZARDS, "hazards", InputConstants.KEY_SEMICOLON);
		action(Action.SHIFT_DOWN, "shift_down", InputConstants.KEY_LBRACKET);
		action(Action.SHIFT_UP, "shift_up", InputConstants.KEY_RBRACKET);
		action(Action.TRANSMISSION, "transmission", InputConstants.KEY_BACKSLASH);
		action(Action.ASSISTS, "assists", InputConstants.KEY_N);
		action(Action.ENGINE, "engine", InputConstants.KEY_J);
		action(Action.SLOW_MOTION, "slow_motion", InputConstants.KEY_B);
	}

	private CarControls() {
	}

	private static KeyMapping key(String name, int code) {
		return KeyBindingHelper.registerKeyBinding(new KeyMapping("key.crumplezone." + name, code, CATEGORY));
	}

	private static void action(Action action, String name, int code) {
		ACTIONS[action.ordinal()] = key(name, code);
	}

	static void register() {
	}

	static KeyMapping of(Action action) {
		return ACTIONS[action.ordinal()];
	}

	static void tick(Minecraft mc) {
		LocalPlayer player = mc.player;

		if (player == null || !(player.getVehicle() instanceof CarEntity car) || car.driver() != player) {
			// Presses made on foot are not saved up for later.
			for (KeyMapping k : ACTIONS) {
				while (k.consumeClick()) {
				}
			}

			sent = null;
			return;
		}

		for (Action a : Action.values()) {
			while (ACTIONS[a.ordinal()].consumeClick()) {
				ClientPlayNetworking.send(new CarActionPayload(a));
			}
		}

		Options o = mc.options;
		boolean typing = mc.screen != null;
		float forward = !typing && o.keyUp.isDown() ? 1 : 0;
		float backward = !typing && o.keyDown.isDown() ? 1 : 0;
		float steer = typing ? 0 : (o.keyLeft.isDown() ? 1 : 0) - (o.keyRight.isDown() ? 1 : 0);
		boolean handbrake = !typing && o.keyJump.isDown();
		boolean horn = !typing && HORN.isDown();

		if (Config.client().gamepad && !typing) {
			try (MemoryStack stack = MemoryStack.stackPush()) {
				GLFWGamepadState pad = GLFWGamepadState.malloc(stack);

				if (GLFW.glfwJoystickIsGamepad(GLFW.GLFW_JOYSTICK_1) && GLFW.glfwGetGamepadState(GLFW.GLFW_JOYSTICK_1, pad)) {
					forward = Math.max(forward, trigger(pad.axes(GLFW.GLFW_GAMEPAD_AXIS_RIGHT_TRIGGER)));
					backward = Math.max(backward, trigger(pad.axes(GLFW.GLFW_GAMEPAD_AXIS_LEFT_TRIGGER)));
					float x = stick(pad.axes(GLFW.GLFW_GAMEPAD_AXIS_LEFT_X));
					// Gentle around the middle, full lock at the edge.
					steer = steer != 0 ? steer : -x * (0.45f + 0.55f * Math.abs(x));
					handbrake |= pad.buttons(GLFW.GLFW_GAMEPAD_BUTTON_A) != 0;
					horn |= pad.buttons(GLFW.GLFW_GAMEPAD_BUTTON_LEFT_THUMB) != 0;
					player.turn(stick(pad.axes(GLFW.GLFW_GAMEPAD_AXIS_RIGHT_X)) * 50, stick(pad.axes(GLFW.GLFW_GAMEPAD_AXIS_RIGHT_Y)) * 30);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_RIGHT_BUMPER, Action.SHIFT_UP);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_LEFT_BUMPER, Action.SHIFT_DOWN);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_Y, Action.RECOVER);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_X, Action.LIGHTS);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_B, Action.SLOW_MOTION);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_DPAD_LEFT, Action.LEFT);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_DPAD_RIGHT, Action.RIGHT);
					press(pad, GLFW.GLFW_GAMEPAD_BUTTON_DPAD_UP, Action.HAZARDS);
				}
			}
		}

		CarInputPayload now = CarInputPayload.of(forward, backward, steer, handbrake, horn);

		if (!now.equals(sent) || ++sinceSent >= 10) {
			ClientPlayNetworking.send(now);
			sent = now;
			sinceSent = 0;
		}
	}

	private static void press(GLFWGamepadState pad, int button, Action action) {
		byte now = pad.buttons(button);

		if (now != 0 && padButtons[button] == 0) {
			ClientPlayNetworking.send(new CarActionPayload(action));
		}

		padButtons[button] = now;
	}

	private static float trigger(float v) {
		return Mth.clamp((v + 1) / 2 * 1.08f - 0.06f, 0, 1);
	}

	private static float stick(float v) {
		return Math.abs(v) < 0.12f ? 0 : (Math.abs(v) - 0.12f) / 0.88f * Math.signum(v);
	}
}
