package dev.crumplezone.mixin;

import java.util.ArrayList;
import java.util.List;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.entity.Hull;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Entity.class)
abstract class EntityMixin {
	/** Makes bodywork solid to walk against and climb on, in its real shape rather than as one big box. */
	@ModifyExpressionValue(method = "collide", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/world/level/Level;getEntityCollisions(Lnet/minecraft/world/entity/Entity;Lnet/minecraft/world/phys/AABB;)Ljava/util/List;"))
	private List<VoxelShape> crumplezone$collideWithCars(List<VoxelShape> shapes, @Local(argsOnly = true) Vec3 movement) {
		Entity self = (Entity) (Object) this;

		// Players' own clients decide where they walk; second-guessing them with a shape a few ticks newer only causes rubber-banding.
		if (self instanceof CarEntity || self instanceof ServerPlayer || self.getVehicle() instanceof CarEntity || movement.lengthSqr() == 0) {
			return shapes;
		}

		AABB sweep = self.getBoundingBox().expandTowards(movement).inflate(0.7);
		List<VoxelShape> all = null;

		for (CarEntity car : CarEntity.near(self.level(), sweep)) {
			Hull hull = car.hull();

			if (hull == null) {
				continue;
			}

			for (AABB box : hull.boxes) {
				if (box.intersects(sweep)) {
					if (all == null) {
						all = new ArrayList<>(shapes);
					}

					all.add(Shapes.create(box));
				}
			}
		}

		return all == null ? shapes : all;
	}

	/** Nobody suffocates because their car rolled onto its roof. */
	@Inject(method = "isInWall", at = @At("HEAD"), cancellable = true)
	private void crumplezone$breatheInCars(CallbackInfoReturnable<Boolean> info) {
		if (((Entity) (Object) this).getVehicle() instanceof CarEntity) {
			info.setReturnValue(false);
		}
	}
}
