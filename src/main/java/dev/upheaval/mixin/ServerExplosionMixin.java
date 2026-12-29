package dev.upheaval.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.server.BlastContext;
import dev.upheaval.server.DestructionManager;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.ServerExplosion;
import org.objectweb.asm.Opcodes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ServerExplosion.class)
abstract class ServerExplosionMixin {
    @Unique
    private BlastContext upheaval$context;

    @Inject(method = "interactWithBlocks", at = @At("HEAD"))
    private void upheaval$recordBlocks(List<BlockPos> targets, CallbackInfo ci) {
        this.upheaval$context = DestructionManager.beforeBlocks((ServerExplosion) (Object) this, targets);
    }

    @Inject(method = "explode", at = @At("RETURN"))
    private void upheaval$afterExplosion(CallbackInfoReturnable<Integer> cir) {
        DestructionManager.afterExplosion((ServerExplosion) (Object) this, this.upheaval$context);
        this.upheaval$context = null;
    }

    @ModifyExpressionValue(method = "calculateExplodedPositions",
        at = @At(value = "FIELD", target = "Lnet/minecraft/world/level/ServerExplosion;radius:F", opcode = Opcodes.GETFIELD))
    private float upheaval$scaleCrater(float radius) {
        UpheavalConfig.World cfg = UpheavalConfig.world();
        return cfg.enabled ? radius * cfg.craterScale : radius;
    }
}
