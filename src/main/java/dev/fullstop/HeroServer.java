package dev.fullstop;

import dev.fullstop.entity.RunOnEntity;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectCategory;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntitySelector;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.animal.golem.AbstractGolem;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.boss.enderdragon.EnderDragonPart;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.npc.villager.AbstractVillager;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Everything the hero does, resolved on the server. */
public final class HeroServer {
	private static final Map<UUID, State> STATES = new HashMap<>();

	/** Ticks of charge for a full-power Period. */
	public static final int FULL_CHARGE = 60;
	/** Length of the End of Story wind-up; matches story/windup.ogg. */
	public static final int STORY_WINDUP = 75;
	private static final int MAX_BARRAGE = 80;

	private enum Air {NONE, RISING, DIVING}

	private static final class State {
		final int[] cooldown = new int[Move.ALL.length];
		int charge = -1;
		int barrage = -1;
		int story = -1;
		Air air = Air.NONE;
		int airTicks;
		Vec3 dive = Vec3.ZERO;
		double diveFrom;
		float sprint;
		boolean boomed;
		int deflect;
		boolean wasGrounded = true;
		double peak;
		boolean leftJab;
		int leapt = -99;

		boolean busy() {
			return this.charge >= 0 || this.barrage >= 0 || this.story >= 0 || this.air != Air.NONE;
		}
	}

	private HeroServer() {
	}

	static void forget(ServerPlayer p) {
		STATES.remove(p.getUUID());
	}

	static void clear() {
		STATES.clear();
	}

	private static State state(ServerPlayer p) {
		return STATES.computeIfAbsent(p.getUUID(), k -> new State());
	}

	// ----------------------------------------------------------------- becoming
	public static void transform(ServerPlayer p, boolean hero) {
		if (Hero.is(p) == hero) return;
		forget(p);
		Hero.set(p, hero);
		Net.animate(p, hero ? Anim.TRANSFORM : Anim.REVERT, 0);
		Net.fx(p.level(), hero ? Fx.TRANSFORM : Fx.REVERT, p.position(), p.getLookAngle(), 1, p);
	}

	// -------------------------------------------------------------------- input
	static void input(ServerPlayer p, Net.Input in) {
		if (p.isSpectator() || !p.isAlive()) return;
		if (in.action() == Net.Input.TOGGLE) {
			// the sigil's own cooldown doubles as a limit on how often everyone nearby gets the light show
			ItemStack sigil = new ItemStack(ModContent.SIGIL);
			if (!in.down() || p.getCooldowns().isOnCooldown(sigil)) return;
			boolean was = Hero.is(p);
			if (was) transform(p, false);
			else if (p.hasInfiniteMaterials() || p.getInventory().hasAnyMatching(i -> i.is(ModContent.SIGIL))) transform(p, true);
			else p.displayClientMessage(Component.translatable("message.fullstop.need_sigil"), true);
			if (Hero.is(p) != was) p.getCooldowns().addCooldown(sigil, 40);
			return;
		}
		if (!Hero.is(p)) return;
		State s = state(p);
		if (in.action() == Net.Input.SUPER_JUMP) {
			if (!in.down() || s.busy() || p.tickCount - s.leapt < 6) return;
			s.leapt = p.tickCount;
			Net.fx(p.level(), Fx.LEAP, p.position(), p.getLookAngle(), 0.6F, p);
			return;
		}
		Move move = Move.byOrdinal(in.action());
		if (move == null) return;
		if (!in.down()) {
			if (move == Move.PERIOD && s.charge >= 0) releasePeriod(p, s);
			if (move == Move.ELLIPSIS && s.barrage >= 0) finishEllipsis(p, s);
			return;
		}
		if (move == Move.COMMA && TimeStop.active(p.level())) {
			TimeStop.stop(p.level());
			return;
		}
		if (s.cooldown[move.ordinal()] > 0 || s.busy()) return;
		switch (move) {
			case PERIOD -> {
				s.charge = 0;
				Net.animate(p, Anim.CHARGE, 0);
			}
			case ELLIPSIS -> {
				s.barrage = 0;
				Net.animate(p, Anim.BARRAGE, 0);
			}
			case EM_DASH -> dash(p, s);
			case COMMA -> {
				Net.animate(p, Anim.COMMA, 0);
				cool(p, s, move);
				WorldTasks.later(8, () -> TimeStop.start(p.level(), p.position()));
			}
			case EXCLAMATION -> leap(p, s);
			case END_OF_STORY -> {
				s.story = 0;
				Net.animate(p, Anim.STORY_WINDUP, 0);
				Net.fx(p.level(), Fx.STORY_WINDUP, p.position(), p.getLookAngle(), 1, p);
			}
		}
	}

	private static void cool(ServerPlayer p, State s, Move m) {
		s.cooldown[m.ordinal()] = m.cooldown;
		Net.send(p, new Net.Cooldown(m.ordinal(), m.cooldown));
	}

	// --------------------------------------------------------------------- tick
	static void tick(ServerPlayer p) {
		if (!Hero.is(p)) return;
		State s = state(p);
		if (!p.isAlive() || p.isSpectator()) {
			forget(p);
			return;
		}
		if (p.tickCount % 20 == 1) Hero.applyBody(p, true);
		p.getFoodData().setFoodLevel(20);
		p.getFoodData().setSaturation(5);
		p.setAirSupply(p.getMaxAirSupply());
		p.setTicksFrozen(0);
		if (p.isOnFire()) p.clearFire();
		if (p.tickCount % 10 == 0) {
			if (p.getHealth() < p.getMaxHealth()) p.heal(4);
			p.getActiveEffects().stream().map(MobEffectInstance::getEffect)
				.filter(e -> e.value().getCategory() == MobEffectCategory.HARMFUL).toList().forEach(p::removeEffect);
		}
		for (int i = 0; i < s.cooldown.length; i++) if (s.cooldown[i] > 0) s.cooldown[i]--;
		if (s.deflect > 0) s.deflect--;

		if (s.charge >= 0 && s.charge < 20 * 60) s.charge++;
		if (s.barrage >= 0) barrage(p, s);
		if (s.story >= 0) story(p, s);
		if (s.air != Air.NONE) airborne(p, s);
		sprint(p, s);
		landing(p, s);
	}

	private static void sprint(ServerPlayer p, State s) {
		boolean run = p.isSprinting() && !p.isPassenger() && !p.getAbilities().flying && s.charge < 0;
		float before = s.sprint;
		s.sprint = Mth.clamp(s.sprint + (run ? 1 / 45F : -1 / 6F), 0, 1);
		if (s.sprint != before) Hero.setSprint(p, s.sprint * s.sprint);
		if (s.sprint >= 0.96F && !s.boomed) {
			s.boomed = true;
			Net.fx(p.level(), Fx.SONIC_BOOM, p.position().add(0, 1, 0), p.getLookAngle().horizontal().normalize(), 1, p);
		}
		if (s.sprint < 0.3F) s.boomed = false;
	}

	private static void landing(ServerPlayer p, State s) {
		if (p.onGround()) {
			double fell = s.peak - p.getY();
			if (!s.wasGrounded && fell > 9 && s.air == Air.NONE) {
				Net.fx(p.level(), Fx.LAND, p.position(), new Vec3(0, 1, 0), (float) Mth.clamp(fell / 40, 0.25, 1), p);
				Net.animate(p, Anim.LAND, 0);
			}
			s.peak = p.getY();
		} else if (p.isInWater() || p.getAbilities().flying) {
			s.peak = p.getY();
		} else {
			s.peak = Math.max(s.peak, p.getY());
		}
		s.wasGrounded = p.onGround();
	}

	// ---------------------------------------------------------------- the punch
	/** Left click with an empty hand. It is always enough. */
	public static void jab(ServerPlayer p, Entity target) {
		State s = state(p);
		s.leftJab = !s.leftJab;
		Vec3 look = p.getLookAngle();
		if (target instanceof EnderDragonPart part) target = part.parentMob;
		if (target instanceof Projectile shot) {
			shot.setDeltaMovement(look.scale(4));
			shot.setOwner(p);
			shot.hurtMarked = true;
			Net.fx(p.level(), Fx.DEFLECT, shot.position(), look, 1, p);
			return;
		}
		if (target instanceof LivingEntity living) {
			if (living instanceof Player other && (Hero.is(other) || !p.canHarmPlayer(other))) {
				Net.fx(p.level(), Fx.DEFLECT, other.getBoundingBox().getCenter(), look, 2, p);
				return;
			}
			Vec3 at = contact(p, living);
			Net.fx(p.level(), Fx.KILL, at, look, TimeStop.isFrozen(living) ? 0.35F : 1, living);
			finish(p, living, look, 2.6F);
		} else {
			target.hurtServer(p.level(), p.damageSources().playerAttack(p), 10_000);
		}
	}

	private static Vec3 contact(ServerPlayer p, LivingEntity e) {
		Vec3 eye = p.getEyePosition();
		return e.getBoundingBox().inflate(0.05).clip(eye, eye.add(p.getLookAngle().scale(12))).orElse(e.getBoundingBox().getCenter());
	}

	/** End a living thing, wherever it is in time. */
	static void finish(ServerPlayer p, LivingEntity victim, Vec3 dir, float launch) {
		TimeStop.whenMoving(victim, () -> {
			if (!victim.isAlive() || victim.isRemoved()) return;
			ServerLevel level = (ServerLevel) victim.level();
			if (victim instanceof RunOnEntity boss) {
				boss.finishedBy(p, dir);
				return;
			}
			DamageSource src = p.damageSources().playerAttack(p);
			victim.invulnerableTime = 0;
			if (victim instanceof EnderDragon dragon) {
				dragon.hurt(level, dragon.head, src, 100_000);
				return;
			}
			victim.hurtServer(level, src, 1_000_000);
			if (victim.isAlive() && !(victim instanceof Player)) {      // phase shields, armour caps, anything clever
				victim.setHealth(0);
				victim.die(src);
			}
			launch(victim, dir, launch);
		});
	}

	/** Bodies leave at speed and take some scenery with them. */
	private static void launch(LivingEntity victim, Vec3 dir, float speed) {
		ServerLevel level = (ServerLevel) victim.level();
		Vec3 v = new Vec3(dir.x, dir.y * 0.7 + 0.16, dir.z).normalize().scale(speed);
		victim.setDeltaMovement(v);
		victim.hurtMarked = true;
		int[] age = {0};
		boolean[] hit = {false};
		WorldTasks.add(() -> {
			if (victim.isRemoved() || victim.isAlive() || age[0]++ > 16) return false;
			Vec3 now = v.scale(Math.pow(0.95, age[0]));
			victim.setDeltaMovement(now);
			victim.hurtMarked = true;
			AABB ahead = victim.getBoundingBox().expandTowards(now.scale(1.2)).deflate(0.12);
			boolean solid = false;
			for (BlockPos b : BlockPos.betweenClosed(ahead)) {
				BlockState st = level.getBlockState(b);
				if (!st.isAir() && !st.getCollisionShape(level, b).isEmpty() && b.getY() >= victim.getY() - 0.2) {
					solid = true;
					break;
				}
			}
			if (solid) {
				if (Config.get().terrainDamage) {
					Destruction.Bite bite = new Destruction.Bite(level);
					BlockPos.betweenClosed(ahead).forEach(b -> {
						if (b.getY() >= victim.getY() - 0.2) bite.carve(b);
					});
					bite.finish(victim.position(), dir, 0.8F);
				}
				if (!hit[0]) {
					hit[0] = true;
					Net.fx(level, Fx.CORPSE_IMPACT, victim.getBoundingBox().getCenter(), dir, 1, victim);
				}
			}
			return true;
		});
	}

	private static boolean spared(ServerPlayer p, LivingEntity e) {
		if (e == p || Hero.is(e) || e.isAlliedTo(p)) return true;
		if (e instanceof Player other) return !p.canHarmPlayer(other) || other.isCreative();
		if (!Config.get().spareInnocents) return false;
		return e instanceof AbstractVillager || e instanceof AbstractGolem || e instanceof ArmorStand || e.hasCustomName()
			|| e instanceof TamableAnimal pet && pet.isTame();
	}

	/** Everything within {@code radius} of the segment a-b is finished. */
	static void sweep(ServerPlayer p, Vec3 a, Vec3 b, float radius, Vec3 dir, float launch) {
		AABB box = new AABB(a, b).inflate(radius);
		Vec3 ab = b.subtract(a);
		double len2 = Math.max(1e-6, ab.lengthSqr());
		for (Entity e : p.level().getEntities(p, box, EntitySelector.ENTITY_STILL_ALIVE)) {
			Vec3 c = e.getBoundingBox().getCenter();
			Vec3 near = a.add(ab.scale(Mth.clamp(c.subtract(a).dot(ab) / len2, 0, 1)));
			if (c.distanceTo(near) > radius + e.getBbWidth() * 0.5 + e.getBbHeight() * 0.25) continue;
			if (e instanceof LivingEntity l) {
				if (!spared(p, l)) finish(p, l, dir.add(c.subtract(near).scale(0.12)).normalize(), launch);
			} else if (e instanceof Projectile) {
				e.discard();
			} else {
				e.setDeltaMovement(dir.scale(launch));
				e.hurtMarked = true;
			}
		}
	}

	private static void burst(ServerPlayer p, Vec3 c, float radius, float launch) {
		for (LivingEntity l : p.level().getEntitiesOfClass(LivingEntity.class, new AABB(c, c).inflate(radius), LivingEntity::isAlive)) {
			Vec3 out = l.getBoundingBox().getCenter().subtract(c);
			if (out.length() > radius || spared(p, l)) continue;
			finish(p, l, out.horizontal().normalize().add(0, 0.7, 0).normalize(), launch);
		}
	}

	// ----------------------------------------------------------------- PERIOD .
	private static void releasePeriod(ServerPlayer p, State s) {
		float power = Mth.clamp((s.charge - 3) / (FULL_CHARGE - 3F), 0, 1);
		s.charge = -1;
		cool(p, s, Move.PERIOD);
		Net.animate(p, Anim.PERIOD_STRIKE, power);
		WorldTasks.later(3, () -> {
			if (!p.isAlive()) return;
			Vec3 dir = p.getLookAngle();
			Vec3 from = p.getEyePosition().subtract(0, 0.25, 0);
			Net.fx(p.level(), Fx.PERIOD_RELEASE, from.add(dir), dir, power, p);
			sweep(p, from, from.add(dir.scale(7)), 2.4F, dir, 2.4F + power * 2);
			float len = Mth.lerp(power, 13, 118), rad = Mth.lerp(power * power, 1.5F, 8.5F);
			Destruction.tunnel(p, from, dir, len, rad, Mth.lerp(power, 6, 10),
				at -> Net.fx(p.level(), Fx.TUNNEL_FRONT, at, dir, rad, p),
				() -> Net.fx(p.level(), Fx.TUNNEL_END, from.add(dir.scale(len * Config.get().terrainScale)), dir, power, p));
		});
	}

	// -------------------------------------------------------------- ELLIPSIS ...
	private static void barrage(ServerPlayer p, State s) {
		if (++s.barrage > MAX_BARRAGE) {
			finishEllipsis(p, s);
			return;
		}
		if (s.barrage < 3) return;
		Vec3 dir = p.getLookAngle(), eye = p.getEyePosition().subtract(0, 0.3, 0);
		sweep(p, eye.add(dir), eye.add(dir.scale(7.5)), 2.3F, dir, 2.2F);
		if (s.barrage % 2 == 0) {
			Vec3 side = dir.cross(new Vec3(0, 1, 0)).normalize(), up = side.cross(dir);
			double a = p.getRandom().nextDouble() * Math.PI * 2, q = Math.sqrt(p.getRandom().nextDouble()) * 2.6;
			Vec3 aim = dir.scale(9).add(side.scale(Math.cos(a) * q)).add(up.scale(Math.sin(a) * q));
			HitResult hit = p.level().clip(new ClipContext(eye, eye.add(aim), ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, p));
			boolean wall = hit.getType() != HitResult.Type.MISS;
			Net.fx(p.level(), Fx.ELLIPSIS_HIT, hit.getLocation(), aim.normalize(), wall ? 1 : 0, p);
			if (wall) Destruction.blast(p, hit.getLocation().add(aim.normalize().scale(0.6)), 1.35F);
		}
	}

	private static void finishEllipsis(ServerPlayer p, State s) {
		s.barrage = -1;
		cool(p, s, Move.ELLIPSIS);
		Net.animate(p, Anim.BARRAGE_FINISH, 0);
		Vec3 dir = p.getLookAngle(), eye = p.getEyePosition().subtract(0, 0.3, 0);
		for (int i = 0; i < 3; i++) {
			int n = i;
			WorldTasks.later(5 + 7 * i, () -> {
				Vec3 at = eye.add(dir.scale(new float[]{9, 19, 32}[n]));
				float r = new float[]{3, 4.6F, 6.8F}[n];
				Net.fx(p.level(), Fx.DOT, at, dir, n + 1, p);
				burst(p, at, r + 3.5F, 2.2F + n * 0.5F);
				Destruction.blast(p, at, r);
			});
		}
	}

	// ----------------------------------------------------------------- EM DASH —
	private static void dash(ServerPlayer p, State s) {
		cool(p, s, Move.EM_DASH);
		Vec3 dir = p.getLookAngle();
		Vec3 a = p.position().add(0, 0.9, 0);
		// must agree with HeroInput's client-side motion
		Vec3 b = a.add(dir.scale(28));
		HitResult hit = p.level().clip(new ClipContext(a, b, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, p));
		Vec3 end = hit.getType() == HitResult.Type.MISS ? b : hit.getLocation();
		Net.animate(p, Anim.DASH, 0);
		Net.fx(p.level(), Fx.DASH, a, end.subtract(a), 1, p);
		p.resetFallDistance();
		Set<LivingEntity> marked = new HashSet<>();
		for (LivingEntity l : p.level().getEntitiesOfClass(LivingEntity.class, new AABB(a, end).inflate(3), LivingEntity::isAlive)) {
			if (spared(p, l)) continue;
			Vec3 c = l.getBoundingBox().getCenter(), d = end.subtract(a);
			double t = Mth.clamp(c.subtract(a).dot(d) / Math.max(1e-6, d.lengthSqr()), 0, 1);
			if (c.distanceTo(a.add(d.scale(t))) < 2.2 + l.getBbWidth() * 0.5) marked.add(l);
		}
		WorldTasks.later(13, () -> {
			Net.fx(p.level(), Fx.DASH_CUT, a, end.subtract(a), marked.size(), p);
			for (LivingEntity l : marked) {
				if (!l.isAlive()) continue;
				Net.fx(p.level(), Fx.KILL, l.getBoundingBox().getCenter(), dir, 0.5F, l);
				finish(p, l, dir.add(0, 0.25, 0).normalize(), 1.5F);
			}
		});
	}

	// ------------------------------------------------------------- EXCLAMATION !
	private static void leap(ServerPlayer p, State s) {
		cool(p, s, Move.EXCLAMATION);
		s.airTicks = 0;
		boolean high = p.level().clip(new ClipContext(p.position(), p.position().subtract(0, 6, 0), ClipContext.Block.COLLIDER, ClipContext.Fluid.ANY, p)).getType() == HitResult.Type.MISS;
		if (high) {
			dive(p, s);
			return;
		}
		s.air = Air.RISING;
		push(p, new Vec3(0, 2.9, 0));
		Net.animate(p, Anim.LEAP, 0);
		Net.fx(p.level(), Fx.LEAP, p.position(), p.getLookAngle(), 1, p);
	}

	private static void dive(ServerPlayer p, State s) {
		s.air = Air.DIVING;
		s.airTicks = 0;
		s.diveFrom = p.getY();
		Vec3 look = p.getLookAngle();
		// anything flatter than ~25 degrees down becomes a steep forward dive
		s.dive = look.y < -0.42 ? look : new Vec3(look.x * 0.45, -1, look.z * 0.45).normalize();
		Net.animate(p, Anim.DIVE, 0);
	}

	private static void push(ServerPlayer p, Vec3 v) {
		p.setDeltaMovement(v);
		p.hurtMarked = true;
	}

	private static void airborne(ServerPlayer p, State s) {
		s.airTicks++;
		p.resetFallDistance();
		if (s.air == Air.RISING) {
			if (s.airTicks == 13) push(p, new Vec3(0, 0.25, 0));
			if (s.airTicks >= 18) dive(p, s);
			return;
		}
		boolean landed = s.airTicks > 1 && (p.onGround() || p.horizontalCollision || p.isInWater());
		if (landed) {
			s.air = Air.NONE;
			s.peak = p.getY();
			float power = (float) Mth.clamp((s.diveFrom - p.getY()) / 45, 0.35, 1);
			Vec3 at = p.position();
			Net.animate(p, Anim.SLAM_LAND, power);
			Net.fx(p.level(), Fx.SLAM, at, new Vec3(0, 1, 0), power, p);
			float r = Mth.lerp(power, 6, 13);
			burst(p, at, r * 1.9F, 2.4F + power);
			Destruction.crater(p, at, r, r * 0.5F);
			push(p, Vec3.ZERO);
		} else if (s.airTicks > 100 || p.getY() < p.level().getMinY() - 20) {
			s.air = Air.NONE;
		} else {
			push(p, s.dive.scale(4.2));
		}
	}

	// ----------------------------------------------------------- END OF STORY .||
	private static void story(ServerPlayer p, State s) {
		p.resetFallDistance();
		s.story++;
		if (s.story >= 8 && s.story <= 48 && s.story % 4 == 0) {
			float r = s.story / 4F;
			Destruction.strip(p.level(), p.position().add(0, 1, 0), r - 2, r + 0.5F);
		}
		if (s.story < STORY_WINDUP) return;
		s.story = -1;
		cool(p, s, Move.END_OF_STORY);
		Net.animate(p, Anim.STORY_STRIKE, 0);
		WorldTasks.later(3, () -> {
			if (!p.isAlive()) return;
			ServerLevel level = p.level();
			Vec3 dir = p.getLookAngle();
			Vec3 from = p.getEyePosition().subtract(0, 0.25, 0);
			Net.fx(level, Fx.STORY_RELEASE, from.add(dir), dir, 1, p);
			sweep(p, from, from.add(dir.scale(10)), 6, dir, 5);
			if (level.isRaining()) level.setWeatherParameters(12_000, 0, false, false);
			Destruction.tunnel(p, from, dir, 200, 14.5F, 9,
				at -> Net.fx(level, Fx.TUNNEL_FRONT, at, dir, 14.5F, p),
				() -> Net.fx(level, Fx.STORY_END, from.add(dir.scale(200 * Config.get().terrainScale)), dir, 1, p));
		});
	}

	// ------------------------------------------------------------ being hit back
	/** @return true if the damage should be ignored */
	public static boolean shrugOff(ServerPlayer p, DamageSource src) {
		State s = state(p);
		Entity by = src.getDirectEntity();
		if (by != null && s.deflect == 0) {
			s.deflect = 6;
			Vec3 from = by.getBoundingBox().getCenter();
			Vec3 at = p.getBoundingBox().inflate(0.1).clip(from, p.getBoundingBox().getCenter()).orElse(p.getBoundingBox().getCenter());
			Net.fx(p.level(), Fx.DEFLECT, at, from.subtract(at).normalize(), 1, p);
		}
		return true;
	}
}
