package dev.upheaval.client.fx;

import dev.upheaval.client.audio.DestructionAudio;
import dev.upheaval.client.sim.ChunkViews;
import dev.upheaval.client.sim.DustSystem;
import dev.upheaval.client.sim.FragmentSystem;
import dev.upheaval.client.sim.GrainSystem;
import dev.upheaval.client.sim.Wind;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.core.FastRandom;
import dev.upheaval.net.ChunkEndPayload;
import dev.upheaval.net.ChunkSpawnPayload;
import dev.upheaval.net.ChunkSyncPayload;
import dev.upheaval.net.DestructionPayload;
import dev.upheaval.world.LevelVoxelField;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

/** Everything visible and audible that this mod simulates in one client level. */
public final class Effects {
    public final ClientLevel level;
    public final LevelVoxelField world;
    public final FragmentSystem fragments;
    public final GrainSystem grains;
    public final DustSystem dust;
    public final ChunkViews chunks = new ChunkViews();
    public final CameraShake shake = new CameraShake();
    public final Governor governor = new Governor();
    public final DestructionAudio audio;
    /** Points towards the sun, or the moon at night. */
    public final Vector3f sun = new Vector3f(0f, 1f, 0f);
    private final EffectDirector director;
    private final Wind wind = new Wind();
    private final FastRandom rng = new FastRandom(System.nanoTime());
    private float fallSpeed;

    public Effects(ClientLevel level, UpheavalConfig.Client cfg) {
        this.level = level;
        this.world = new LevelVoxelField(level);
        this.fragments = new FragmentSystem(cfg.maxFragments, this.rng);
        this.grains = new GrainSystem(cfg.maxGrains, this.rng);
        this.dust = new DustSystem(cfg.maxDust, this.rng);
        this.audio = new DestructionAudio(this.world, this.rng);
        Emitter emitter = new Emitter(level, this.world, this.fragments, this.grains, this.dust, this.rng);
        this.director = new EffectDirector(emitter, this.shake, this.audio, this.governor);
    }

    public boolean fits(UpheavalConfig.Client cfg) {
        return this.fragments.pool.capacity == cfg.maxFragments && this.grains.capacity == cfg.maxGrains && this.dust.capacity == cfg.maxDust;
    }

    public void tick(Minecraft mc) {
        long start = System.nanoTime();
        Camera camera = mc.gameRenderer.getMainCamera();
        Vec3 eye = camera.isInitialized() ? camera.position() : mc.player == null ? Vec3.ZERO : mc.player.getEyePosition();
        this.updateSun(camera);
        this.world.tick();
        this.wind.tick(this.level);
        this.shake.tick();
        this.director.tick(eye);
        this.chunks.tick(this.level);
        this.director.chunkMotion(this.chunks);
        this.fragments.tick(this.level, this.world, this.wind, eye, this.governor.quality(), this.director);
        this.grains.tick(this.world, this.wind);
        this.dust.tick(this.level, this.world, this.wind, eye, this.sun.x, this.sun.y, this.sun.z);
        this.playerLanding(mc.player);
        this.audio.tick(eye);
        this.governor.tick((System.nanoTime() - start) / 1e6f, this.load());
    }

    private float load() {
        float f = this.fragments.pool.count / (float) Math.max(this.fragments.pool.capacity, 1);
        float d = this.dust.count / (float) Math.max(this.dust.capacity, 1);
        return Math.max(f, d);
    }

    private void updateSun(Camera camera) {
        if (!camera.isInitialized()) {
            return;
        }
        double a = Math.toRadians(camera.attributeProbe().getValue(EnvironmentAttributes.SUN_ANGLE, 1f));
        float y = (float) Math.cos(a);
        float flip = y < -0.05f ? -1f : 1f;
        this.sun.set((float) -Math.sin(a) * flip, Math.max(y * flip, 0.05f), 0.18f).normalize();
    }

    private void playerLanding(LocalPlayer player) {
        if (player == null) {
            return;
        }
        if (player.onGround()) {
            if (this.fallSpeed > 13f && UpheavalConfig.client().landingEffects) {
                this.director.landing(player.getX(), player.getY(), player.getZ(), null, this.fallSpeed, 0.35f);
                this.shake.add(Math.min((this.fallSpeed - 10f) * 0.02f, 0.5f));
            }
            this.fallSpeed = 0f;
        } else {
            boolean flying = player.getAbilities().flying || player.isFallFlying() || player.isInWater();
            this.fallSpeed = flying ? 0f : (float) Math.max(-player.getDeltaMovement().y * 20, 0);
        }
    }

    // ---- Inputs ----------------------------------------------------------------------------------------------------

    public void destruction(DestructionPayload p) {
        this.director.event(p);
    }

    public void chunkSpawn(ChunkSpawnPayload p) {
        for (int i = 0; i < p.states().length; i++) {
            this.world.expectEmpty((int) Math.floor(p.x() + p.offsets()[i * 3] * 0.5), (int) Math.floor(p.y() + p.offsets()[i * 3 + 1] * 0.5),
                (int) Math.floor(p.z() + p.offsets()[i * 3 + 2] * 0.5));
        }
        this.chunks.spawn(this.level, p, this.rng);
    }

    public void chunkSync(ChunkSyncPayload p) {
        this.chunks.sync(p, this.director);
    }

    public void chunkEnd(ChunkEndPayload p) {
        this.chunks.end(p);
    }

    /** @return whether to skip the vanilla sound and particles */
    public boolean vanillaExplosion(Vec3 centre, float radius) {
        return this.director.vanillaExplosion(centre, radius);
    }

    public boolean blockBroken(BlockPos pos, BlockState state) {
        return this.director.blockBroken(pos, state);
    }

    public boolean blockHit(BlockPos pos, BlockState state, Direction side) {
        return this.director.blockHit(pos, state, side);
    }

    public void fallingBlockGone(FallingBlockEntity e) {
        float speed = (float) -e.getDeltaMovement().y * 20f;
        if (UpheavalConfig.client().landingEffects && speed > 4f) {
            this.director.landing(e.getX(), e.getY(), e.getZ(), e.getBlockState(), speed, 0.5f);
        }
    }

    public void clear() {
        this.fragments.clear();
        this.grains.clear();
        this.dust.clear();
        this.chunks.clear();
        this.shake.clear();
        this.audio.clear();
    }

    public void close() {
        this.clear();
    }

    public String describe() {
        return String.format(java.util.Locale.ROOT, "fragments %d/%d, grains %d/%d, dust %d/%d, chunks %d, voices %d, physics %.2f ms/tick, drawing %.2f ms/frame, frame %.1f ms, quality %.0f%%",
            this.fragments.pool.count, this.fragments.pool.capacity, this.grains.count, this.grains.capacity, this.dust.count, this.dust.capacity,
            this.chunks.all().size(), this.audio.activeVoices(), this.governor.physicsMs(), this.governor.drawMs(), this.governor.frameMs(), this.governor.quality() * 100f);
    }
}
