package dev.umbralight.client.mixin.stratus;

import org.joml.Vector3f;
import org.objectweb.asm.Opcodes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;

import dev.umbralight.client.engine.LightingEngine;

/** Stratus lights its fog and clouds itself. Its sun and moon have to match ours in direction and strength. */
@Pseudo
@Mixin(targets = "dev.stratus.client.render.EnvironmentUniforms", remap = false)
abstract class EnvironmentUniformsMixin {
	@ModifyExpressionValue(
		method = "upload",
		at = @At(value = "FIELD", opcode = Opcodes.GETFIELD, target = "Ldev/stratus/client/render/EnvironmentUniforms$Sky;direction:Lorg/joml/Vector3f;"),
		remap = false
	)
	private Vector3f umbralight$direction(Vector3f original) {
		Vector3f direction = LightingEngine.get().keyDirection();
		return direction == null ? original : direction;
	}

	@ModifyExpressionValue(
		method = "upload",
		at = @At(value = "FIELD", opcode = Opcodes.GETFIELD, target = "Ldev/stratus/client/render/EnvironmentUniforms$Sky;directStrength:F"),
		remap = false
	)
	private float umbralight$darkenMoonlight(float original) {
		return original * LightingEngine.get().atmosphere();
	}
}
