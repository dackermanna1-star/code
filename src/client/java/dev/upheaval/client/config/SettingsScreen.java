package dev.upheaval.client.config;

import com.mojang.serialization.Codec;
import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.config.UpheavalConfig.Client;
import dev.upheaval.config.UpheavalConfig.World;
import dev.upheaval.world.Materials;
import java.util.List;
import java.util.function.Consumer;
import java.util.function.IntFunction;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.locale.Language;
import net.minecraft.network.chat.Component;
import org.jspecify.annotations.Nullable;

/** In-game settings. Less common options (lists, overrides, server budgets) are only in {@code config/upheaval.json}. */
public final class SettingsScreen extends OptionsSubScreen {
    private static final String KEY = "options.upheaval.";

    public SettingsScreen(@Nullable Screen parent) {
        super(parent, Minecraft.getInstance().options, Component.translatable(KEY + "title"));
    }

    @Override
    protected void addOptions() {
        Client c = UpheavalConfig.client();
        World w = UpheavalConfig.world();

        this.list.addHeader(header("performance"));
        this.list.addBig(choice("preset", UpheavalConfig.Preset.values(), c.preset, p -> {
            c.apply(p);
            // Everything below follows the preset, so show the screen afresh with the new values.
            this.minecraft.setScreen(new SettingsScreen(this.lastScreen));
        }));
        this.list.addSmall(
            slider("max_fragments", 0, 80, c.maxFragments / 50, 50, "", v -> c.maxFragments = v),
            slider("max_grains", 0, 120, c.maxGrains / 100, 100, "", v -> c.maxGrains = v),
            slider("max_dust", 0, 60, c.maxDust / 40, 40, "", v -> c.maxDust = v),
            slider("simulation_range", 2, 40, c.simulationRange / 8, 8, "blocks", v -> c.simulationRange = v),
            slider("debris_density", 0, 40, Math.round(c.debrisDensity * 10), 10, "%", v -> c.debrisDensity = v / 100f),
            slider("dust_density", 0, 40, Math.round(c.dustDensity * 10), 10, "%", v -> c.dustDensity = v / 100f),
            slider("debris_lifetime", 1, 60, Math.round(c.debrisLifetime / 5), 5, "seconds", v -> c.debrisLifetime = v),
            slider("dust_lifetime", 2, 30, Math.round(c.dustLifetime * 10), 10, "%", v -> c.dustLifetime = v / 100f),
            new OptionInstance<>(KEY + "collision_quality", tooltip("collision_quality"),
                (caption, v) -> Component.translatable(KEY + "collision_quality." + v), new OptionInstance.Enum<>(List.of(0, 1, 2), Codec.INT), c.collisionQuality,
                v -> c.collisionQuality = v),
            toggle("debris_collisions", c.debrisCollisions, v -> c.debrisCollisions = v),
            toggle("adaptive_quality", c.adaptiveQuality, v -> c.adaptiveQuality = v),
            slider("target_fps", 4, 24, c.targetFps / 5, 5, "fps", v -> c.targetFps = v));

        this.list.addHeader(header("visuals"));
        this.list.addSmall(
            toggle("soft_particles", c.softParticles, v -> c.softParticles = v),
            toggle("dust_shading", c.dustShading, v -> c.dustShading = v),
            toggle("contact_shadows", c.contactShadows, v -> c.contactShadows = v),
            toggle("visibility_fog", c.visibilityFog, v -> c.visibilityFog = v),
            slider("camera_shake", 0, 20, Math.round(c.cameraShake * 10), 10, "%", v -> c.cameraShake = v / 100f),
            choice("dust_renderer", UpheavalConfig.Compatibility.values(), c.dustRenderer, v -> c.dustRenderer = v),
            toggle("replace_explosions", c.replaceExplosionEffects, v -> c.replaceExplosionEffects = v),
            toggle("replace_block_break", c.replaceBlockBreakEffects, v -> c.replaceBlockBreakEffects = v),
            toggle("landing_effects", c.landingEffects, v -> c.landingEffects = v));

        this.list.addHeader(header("audio"));
        this.list.addSmall(
            toggle("audio", c.audioEnabled, v -> c.audioEnabled = v),
            slider("audio_volume", 0, 20, Math.round(c.audioVolume * 10), 10, "%", v -> c.audioVolume = v / 100f),
            slider("max_voices", 1, 20, c.maxVoices / 8, 8, "", v -> c.maxVoices = v),
            toggle("reverb", c.reverb, v -> c.reverb = v),
            toggle("occlusion", c.occlusion, v -> c.occlusion = v),
            toggle("speed_of_sound", c.speedOfSound, v -> c.speedOfSound = v));

        this.list.addHeader(header("world"));
        this.list.addSmall(
            toggle("enabled", w.enabled, v -> w.enabled = v),
            choice("world_damage", UpheavalConfig.WorldDamage.values(), w.worldDamage, v -> w.worldDamage = v),
            slider("intensity", 1, 30, Math.round(w.intensity * 10), 10, "%", v -> w.intensity = v / 100f),
            slider("crater_scale", 3, 30, Math.round(w.craterScale * 10), 10, "%", v -> w.craterScale = v / 100f),
            toggle("structural_collapse", w.structuralCollapse, v -> w.structuralCollapse = v),
            toggle("terrain_collapse", w.terrainCollapse, v -> w.terrainCollapse = v),
            slider("structural_strength", 2, 50, Math.round(w.structuralStrength * 10), 10, "%", v -> w.structuralStrength = v / 100f),
            choice("mining_collapse", UpheavalConfig.MiningCollapse.values(), w.miningCollapse, v -> w.miningCollapse = v),
            slider("max_collapse_blocks", 0, 60, w.maxCollapseBlocks / 100, 100, "", v -> w.maxCollapseBlocks = v),
            slider("block_retention", 0, 20, Math.round(w.blockRetention * 20), 5, "%", v -> w.blockRetention = v / 100f),
            toggle("rubble_piles", w.rubblePiles, v -> w.rubblePiles = v),
            toggle("impact_damage", w.impactDamage, v -> w.impactDamage = v),
            toggle("entity_damage", w.entityDamage, v -> w.entityDamage = v),
            toggle("keep_containers", w.keepContainersInPlace, v -> w.keepContainersInPlace = v));
    }

    @Override
    public void removed() {
        super.removed();
        UpheavalConfig.save();
        Materials.invalidate();
    }

    private static Component header(String name) {
        return Component.translatable(KEY + "header." + name);
    }

    private static <T> OptionInstance.TooltipSupplier<T> tooltip(String name) {
        String key = KEY + name + ".tooltip";
        return v -> Language.getInstance().has(key) ? Tooltip.create(Component.translatable(key)) : null;
    }

    private static OptionInstance<Boolean> toggle(String name, boolean value, Consumer<Boolean> set) {
        return OptionInstance.createBoolean(KEY + name, tooltip(name), value, set);
    }

    /** A slider over multiples of {@code step}. */
    private static OptionInstance<Integer> slider(String name, int min, int max, int value, int step, String unit, Consumer<Integer> set) {
        IntFunction<Component> label = v -> switch (unit) {
            case "" -> Component.literal(Integer.toString(v));
            case "%" -> Component.literal(v + "%");
            default -> Component.translatable(KEY + "unit." + unit, v);
        };
        return new OptionInstance<>(KEY + name, tooltip(name), (caption, v) -> Component.translatable("options.generic_value", caption, label.apply(v * step)),
            new OptionInstance.IntRange(min, max), Math.min(Math.max(value, min), max), v -> set.accept(v * step));
    }

    private static <E extends Enum<E>> OptionInstance<E> choice(String name, E[] values, E value, Consumer<E> set) {
        Class<E> type = value.getDeclaringClass();
        return new OptionInstance<>(KEY + name, tooltip(name), (caption, v) -> Component.translatable(KEY + name + "." + v.name().toLowerCase(java.util.Locale.ROOT)),
            new OptionInstance.Enum<>(List.of(values), Codec.STRING.xmap(s -> Enum.valueOf(type, s), E::name)), value, set);
    }
}
