package dev.upheaval.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import com.llamalad7.mixinextras.sugar.Share;
import com.llamalad7.mixinextras.sugar.ref.LocalBooleanRef;
import dev.upheaval.client.Simulation;
import dev.upheaval.client.fx.Effects;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.core.particles.ExplosionParticleInfo;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.protocol.game.ClientboundExplodePacket;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.random.WeightedList;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** Hands explosions to the effects layer and, if it takes them, drops the vanilla sound and particles. Knockback stays. */
@Mixin(ClientPacketListener.class)
public class ClientPacketListenerMixin {
    @WrapOperation(method = "handleExplosion", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/multiplayer/ClientLevel;playLocalSound(DDDLnet/minecraft/sounds/SoundEvent;Lnet/minecraft/sounds/SoundSource;FFZ)V"))
    private void upheaval$takeOver(ClientLevel level, double x, double y, double z, SoundEvent sound, SoundSource source, float volume, float pitch, boolean delay,
                                   Operation<Void> original, @Local(argsOnly = true) ClientboundExplodePacket packet, @Share("replaced") LocalBooleanRef replaced) {
        var type = packet.explosionParticle().getType();
        // Wind charges have their own look; ours only adds to it.
        boolean wind = type == ParticleTypes.GUST_EMITTER_LARGE || type == ParticleTypes.GUST_EMITTER_SMALL;
        Effects effects = wind ? null : Simulation.get();
        replaced.set(effects != null && effects.vanillaExplosion(packet.center(), packet.radius()));
        if (!replaced.get()) {
            original.call(level, x, y, z, sound, source, volume, pitch, delay);
        }
    }

    @WrapOperation(method = "handleExplosion", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/multiplayer/ClientLevel;addParticle(Lnet/minecraft/core/particles/ParticleOptions;DDDDDD)V"))
    private void upheaval$skipFlash(ClientLevel level, ParticleOptions particle, double x, double y, double z, double dx, double dy, double dz,
                                    Operation<Void> original, @Share("replaced") LocalBooleanRef replaced) {
        if (!replaced.get()) {
            original.call(level, particle, x, y, z, dx, dy, dz);
        }
    }

    @WrapOperation(method = "handleExplosion", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/multiplayer/ClientLevel;trackExplosionEffects(Lnet/minecraft/world/phys/Vec3;FILnet/minecraft/util/random/WeightedList;)V"))
    private void upheaval$skipPuffs(ClientLevel level, Vec3 centre, float radius, int blocks, WeightedList<ExplosionParticleInfo> particles,
                                    Operation<Void> original, @Share("replaced") LocalBooleanRef replaced) {
        if (!replaced.get()) {
            original.call(level, centre, radius, blocks, particles);
        }
    }
}
