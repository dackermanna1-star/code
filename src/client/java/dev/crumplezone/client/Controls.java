package dev.crumplezone.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.client.render.CarRenderer;
import dev.crumplezone.net.Payloads;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;

import java.util.EnumMap;
import java.util.Map;

/** Keys. Steering, throttle and brakes reuse the movement keys; jump is the handbrake. */
public final class Controls {
	private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(CrumpleZone.id("driving"));
	private static final Map<Payloads.Action.Kind, KeyMapping> ACTIONS = new EnumMap<>(Payloads.Action.Kind.class);
	private static KeyMapping horn;
	private static KeyMapping skeleton;
	private static Payloads.Drive sent;
	private static int since;

	private Controls() {
	}

	private static KeyMapping key(String name, int code) {
		return KeyBindingHelper.registerKeyBinding(new KeyMapping("key.crumplezone." + name, code, CATEGORY));
	}

	static void register() {
		horn = key("horn", InputConstants.KEY_H);
		action(Payloads.Action.Kind.LIGHTS, "lights", InputConstants.KEY_G);
		action(Payloads.Action.Kind.RECOVER, "recover", InputConstants.KEY_R);
		action(Payloads.Action.Kind.ENGINE, "engine", InputConstants.KEY_Y);
		action(Payloads.Action.Kind.SHIFT_UP, "shift_up", InputConstants.KEY_X);
		action(Payloads.Action.Kind.SHIFT_DOWN, "shift_down", InputConstants.KEY_Z);
		action(Payloads.Action.Kind.GEARBOX, "gearbox", InputConstants.KEY_M);
		action(Payloads.Action.Kind.ASSISTS, "assists", InputConstants.KEY_N);
		action(Payloads.Action.Kind.HAZARDS, "hazards", InputConstants.KEY_J);
		action(Payloads.Action.Kind.SEAT, "seat", InputConstants.KEY_V);
		skeleton = key("skeleton", InputConstants.KEY_K);
	}

	private static void action(Payloads.Action.Kind kind, String name, int code) {
		ACTIONS.put(kind, key(name, code));
	}

	static Component name(Payloads.Action.Kind kind) {
		return ACTIONS.get(kind).getTranslatedKeyMessage();
	}

	static void tick(Minecraft mc) {
		while (skeleton.consumeClick()) {
			CarRenderer.skeleton = (CarRenderer.skeleton + 1) % 3;
		}
		LocalPlayer me = mc.player;
		ClientCar car = me == null ? null : CarCamera.car(me);
		if (car == null) {
			sent = null;
			ACTIONS.values().forEach(k -> {
				while (k.consumeClick()) {
					// Pressed on foot; forget it.
				}
			});
			return;
		}
		ACTIONS.forEach((kind, k) -> {
			boolean pressed = false;
			while (k.consumeClick()) {
				pressed = true;
			}
			if (pressed && ClientPlayNetworking.canSend(Payloads.Action.TYPE)) {
				ClientPlayNetworking.send(new Payloads.Action(kind));
			}
		});
		if (car.entity.seatOf((Entity) me) != 0) {
			sent = null;
			return;
		}
		float throttle = mc.options.keyUp.isDown() ? 1 : 0;
		float brake = mc.options.keyDown.isDown() ? 1 : 0;
		float steer = (mc.options.keyLeft.isDown() ? 1 : 0) - (mc.options.keyRight.isDown() ? 1 : 0);
		Payloads.Drive d = new Payloads.Drive(throttle, brake, steer, mc.options.keyJump.isDown(), horn.isDown());
		if ((!d.equals(sent) || ++since >= 10) && ClientPlayNetworking.canSend(Payloads.Drive.TYPE)) {
			ClientPlayNetworking.send(d);
			sent = d;
			since = 0;
		}
	}
}
