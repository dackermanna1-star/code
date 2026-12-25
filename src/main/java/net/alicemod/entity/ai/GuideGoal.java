package net.alicemod.entity.ai;

import java.util.EnumSet;
import java.util.Map;
import net.alicemod.brain.AliceBrain;
import net.alicemod.character.Gesture;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Leads the way somewhere, a stretch at a time, and waits whenever the player falls behind. */
public final class GuideGoal extends Goal {
	private final AliceEntity alice;
	private int pause;
	private int noWay;
	private boolean waiting;

	public GuideGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	private @Nullable GlobalPos target() {
		AliceBrain brain = this.alice.brain();
		if (brain == null || brain.data().mode() != CompanionMode.GUIDE) {
			return null;
		}
		GlobalPos target = brain.guideTarget();
		if (target == null || brain.companion() == null || target.dimension() != this.alice.level().dimension()) {
			brain.data().setMode(CompanionMode.FOLLOW);
			return null;
		}
		return target;
	}

	@Override
	public boolean canUse() {
		return this.target() != null;
	}

	@Override
	public void start() {
		this.pause = 0;
		this.noWay = 0;
		this.alice.standUp();
	}

	@Override
	public void stop() {
		this.alice.getNavigation().stop();
	}

	@Override
	public void tick() {
		GlobalPos target = this.target();
		AliceBrain brain = this.alice.brain();
		ServerPlayer player = brain == null ? null : brain.companion();
		if (target == null || player == null) {
			return;
		}
		double dx = target.pos().getX() + 0.5 - this.alice.getX();
		double dz = target.pos().getZ() + 0.5 - this.alice.getZ();
		if (dx * dx + dz * dz < 49.0) {
			brain.data().setMode(CompanionMode.FOLLOW);
			brain.reactions().react("guide_arrived", Map.of(), player);
			return;
		}
		double behind = this.alice.distanceToSqr(player);
		if (behind > (this.waiting ? 36.0 : 121.0)) {
			if (!this.waiting) {
				this.waiting = true;
				this.alice.getNavigation().stop();
				this.alice.playGesture(Gesture.WAVE);
				brain.reactions().react("guide_waiting", Map.of(), player);
			}
			brain.gaze().attend(player, 20, 1);
			this.alice.faceTowards(player.position(), 12.0f);
			if (behind > 60.0 * 60.0) {
				brain.data().setMode(CompanionMode.FOLLOW);
			}
			return;
		}
		this.waiting = false;
		if (--this.pause > 0 && !this.alice.getNavigation().isDone()) {
			return;
		}
		this.pause = this.adjustedTickDelay(30);
		Vec3 goal = new Vec3(target.pos().getX() + 0.5, target.pos().getY(), target.pos().getZ() + 0.5);
		if (!this.walkTowards(goal, dx, dz) && ++this.noWay > 12) {
			brain.data().setMode(CompanionMode.FOLLOW);
			brain.reactions().react("guide_lost", Map.of(), player);
		}
	}

	private boolean walkTowards(Vec3 goal, double dx, double dz) {
		double length = Math.sqrt(dx * dx + dz * dz);
		double step = Math.min(18.0, length);
		BlockPos ahead = BlockPos.containing(this.alice.getX() + dx / length * step, this.alice.getY(), this.alice.getZ() + dz / length * step);
		if (length > 20.0 && Math.abs(this.alice.getY() - this.alice.level().getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, this.alice.getBlockX(), this.alice.getBlockZ())) < 8.0) {
			ahead = this.alice.level().getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, ahead);
		} else if (length <= 20.0) {
			ahead = BlockPos.containing(goal);
		}
		if (this.alice.getNavigation().moveTo(ahead.getX() + 0.5, ahead.getY(), ahead.getZ() + 0.5, 1.0)) {
			this.noWay = 0;
			return true;
		}
		Vec3 detour = DefaultRandomPos.getPosTowards(this.alice, 14, 7, goal, Math.PI / 2.0);
		return detour != null && this.alice.getNavigation().moveTo(detour.x, detour.y, detour.z, 1.0);
	}
}
