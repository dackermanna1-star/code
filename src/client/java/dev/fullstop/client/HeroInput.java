package dev.fullstop.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.fullstop.Anim;
import dev.fullstop.FullStop;
import dev.fullstop.Hero;
import dev.fullstop.ModSounds;
import dev.fullstop.Move;
import dev.fullstop.Net;
import dev.fullstop.TimeStop;
import dev.fullstop.client.anim.HeroAnims;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.phys.Vec3;

/** Keys, plus the movement that has to feel instant and therefore happens on this side. */
public final class HeroInput {
	private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(FullStop.id("main"));
	private static final int[] DEFAULTS = {InputConstants.KEY_R, InputConstants.KEY_Z, InputConstants.KEY_V, InputConstants.KEY_X, InputConstants.KEY_B, InputConstants.KEY_N};
	public static final KeyMapping[] MOVES = new KeyMapping[Move.ALL.length];
	public static KeyMapping transform;

	private static final boolean[] HELD = new boolean[Move.ALL.length];
	private static int dashTicks, jumpLock;
	private static Vec3 dash = Vec3.ZERO;
	private static boolean toldServer;

	private HeroInput() {
	}

	static void init() {
		transform = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.fullstop.transform", InputConstants.KEY_H, CATEGORY));
		for (Move m : Move.ALL) MOVES[m.ordinal()] = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.fullstop." + m.id, DEFAULTS[m.ordinal()], CATEGORY));
	}

	static void reset() {
		dashTicks = 0;
		java.util.Arrays.fill(HELD, false);
	}

	private static void send(int action, boolean down) {
		if (ClientPlayNetworking.canSend(Net.Input.TYPE)) ClientPlayNetworking.send(new Net.Input(action, down));
		else if (down && !toldServer) {
			toldServer = true;
			HeroHud.notice("message.fullstop.no_server");
		}
	}

	private static Anim anim(LocalPlayer p) {
		HeroAnims.Track t = HeroAnims.of(p.getId());
		return t == null ? Anim.NONE : t.anim;
	}

	/** The hero is rooted to the spot: their input is ignored until the punch lands. */
	public static boolean locked(LocalPlayer p) {
		if (!Hero.is(p)) return TimeStop.isFrozen(p);
		HeroAnims.Track t = HeroAnims.of(p.getId());
		if (t == null) return false;
		return switch (t.anim) {
			case STORY_WINDUP, DIVE -> true;
			case STORY_STRIKE -> t.time(1) < 34;
			case SLAM_LAND -> t.time(1) < 12;
			case PERIOD_STRIKE -> t.time(1) < 8;
			default -> dashTicks > 0;
		};
	}

	static void tick(Minecraft mc) {
		LocalPlayer p = mc.player;
		if (p == null || mc.isPaused()) return;
		while (transform.consumeClick()) send(Net.Input.TOGGLE, true);
		if (!Hero.is(p) || p.isSpectator() || !p.isAlive()) {
			for (KeyMapping k : MOVES) while (k.consumeClick()) ;
			return;
		}
		for (Move m : Move.ALL) {
			int i = m.ordinal();
			boolean pressed = false;
			while (MOVES[i].consumeClick()) pressed = true;
			if (m == Move.PERIOD || m == Move.ELLIPSIS) {
				boolean down = MOVES[i].isDown() && mc.screen == null;
				if (pressed && !HELD[i] && ready(m)) {
					HELD[i] = true;
					send(i, true);
				}
				if (HELD[i] && !down) {
					HELD[i] = false;
					send(i, false);
				}
			} else if (pressed && ready(m)) {
				send(i, true);
				if (m == Move.EM_DASH && !locked(p) && anim(p) != Anim.CHARGE && anim(p) != Anim.BARRAGE && anim(p) != Anim.LEAP) startDash(p);
			}
		}
		if (dashTicks > 0) {
			dashTicks--;
			p.setDeltaMovement(dashTicks == 0 ? dash.scale(0.12) : dash);
			p.resetFallDistance();
			if (p.horizontalCollision) dashTicks = 0;
		}
		Anim now = anim(p);
		if (now == Anim.STORY_WINDUP || now == Anim.STORY_STRIKE && locked(p)) p.setDeltaMovement(Vec3.ZERO);
		if (now == Anim.CHARGE) p.setDeltaMovement(p.getDeltaMovement().multiply(0.5, p.getDeltaMovement().y < 0 ? 0.55 : 1, 0.5));
		superJump(mc, p);
	}

	private static boolean ready(Move m) {
		if (m == Move.COMMA && TimeStop.client != null) return true;
		if (HeroHud.remaining(m) <= 0) return true;
		Sounds.ui(ModSounds.UI_DENIED, 1, 0.5F);
		HeroHud.denied(m);
		return false;
	}

	private static void startDash(LocalPlayer p) {
		// four ticks at seven blocks each: must agree with HeroServer.dash
		dash = p.getLookAngle().scale(7);
		dashTicks = 5;
		HeroAnims.play(p, Anim.DASH, 0);
	}

	/** Sneak and jump together to leave the area. */
	private static void superJump(Minecraft mc, LocalPlayer p) {
		if (jumpLock > 0) jumpLock--;
		if (jumpLock == 0 && p.onGround() && mc.options.keyJump.isDown() && mc.options.keyShift.isDown() && !locked(p) && !p.getAbilities().flying) {
			jumpLock = 12;
			Vec3 look = p.getLookAngle();
			p.setDeltaMovement(look.x * 1.9, 2.1, look.z * 1.9);
			send(Net.Input.SUPER_JUMP, true);
		}
	}
}
