package dev.fullstop;

import com.mojang.serialization.Codec;
import net.fabricmc.fabric.api.attachment.v1.AttachmentRegistry;
import net.fabricmc.fabric.api.attachment.v1.AttachmentSyncPredicate;
import net.fabricmc.fabric.api.attachment.v1.AttachmentType;
import net.minecraft.core.Holder;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.ai.attributes.Attribute;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.AttributeModifier.Operation;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;

/** Who is the hero, and what that does to their body. */
@SuppressWarnings("UnstableApiUsage")
public final class Hero {
	/** Saved with the player, kept through death, visible to every client. */
	private static final AttachmentType<Boolean> HERO = AttachmentRegistry.create(FullStop.id("hero"),
		b -> b.persistent(Codec.BOOL).copyOnDeath().syncWith(ByteBufCodecs.BOOL, AttachmentSyncPredicate.all()));

	private static final Identifier BODY = FullStop.id("hero_body");
	private static final Identifier SPRINT = FullStop.id("hero_sprint");

	private record Mod(Holder<Attribute> attribute, double amount, Operation op) {
	}

	private static final Mod[] MODS = {
		new Mod(Attributes.MOVEMENT_SPEED, 0.35, Operation.ADD_MULTIPLIED_BASE),
		new Mod(Attributes.JUMP_STRENGTH, 0.26, Operation.ADD_VALUE),
		new Mod(Attributes.STEP_HEIGHT, 0.9, Operation.ADD_VALUE),
		new Mod(Attributes.BLOCK_BREAK_SPEED, 40, Operation.ADD_VALUE),
		new Mod(Attributes.ENTITY_INTERACTION_RANGE, 2.5, Operation.ADD_VALUE),
		new Mod(Attributes.ATTACK_SPEED, 40, Operation.ADD_VALUE),
		new Mod(Attributes.KNOCKBACK_RESISTANCE, 1, Operation.ADD_VALUE),
		new Mod(Attributes.EXPLOSION_KNOCKBACK_RESISTANCE, 1, Operation.ADD_VALUE),
		new Mod(Attributes.FALL_DAMAGE_MULTIPLIER, -1, Operation.ADD_MULTIPLIED_TOTAL),
		new Mod(Attributes.WATER_MOVEMENT_EFFICIENCY, 1, Operation.ADD_VALUE),
	};

	private Hero() {
	}

	static void init() {
	}

	public static boolean is(Entity e) {
		return e instanceof Player p && p.getAttachedOrElse(HERO, false);
	}

	static void set(ServerPlayer player, boolean hero) {
		if (hero) player.setAttached(HERO, true);
		else player.removeAttached(HERO);
		applyBody(player, hero);
	}

	/** Modifiers are transient, so this also repairs them after login and respawn. */
	static void applyBody(ServerPlayer player, boolean hero) {
		for (Mod m : MODS) {
			AttributeInstance a = player.getAttribute(m.attribute);
			if (a == null) continue;
			if (hero && !a.hasModifier(BODY)) a.addTransientModifier(new AttributeModifier(BODY, m.amount, m.op));
			else if (!hero) a.removeModifier(BODY);
		}
		if (!hero) setSprint(player, 0);
	}

	/** ramp 0..1: how far into a full-tilt run the hero is. */
	static void setSprint(ServerPlayer player, float ramp) {
		AttributeInstance a = player.getAttribute(Attributes.MOVEMENT_SPEED);
		if (a == null) return;
		if (ramp <= 0) a.removeModifier(SPRINT);
		else a.addOrUpdateTransientModifier(new AttributeModifier(SPRINT, ramp * 3.4, Operation.ADD_MULTIPLIED_BASE));
	}
}
