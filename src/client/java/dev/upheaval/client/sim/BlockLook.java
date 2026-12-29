package dev.upheaval.client.sim;

import com.mojang.blaze3d.platform.NativeImage;
import dev.upheaval.client.mixin.SpriteContentsAccessor;
import dev.upheaval.core.Matter;
import dev.upheaval.world.Materials;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.client.renderer.block.model.BlockModelPart;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;

/**
 * How debris from one block state looks: which texture its fragments are cut from and what colour its dust is. Dust
 * colour is averaged from the texture itself, so resource packs and modded blocks work without configuration.
 */
public final class BlockLook {
    private static final Map<BlockState, BlockLook> CACHE = new IdentityHashMap<>();

    public final BlockState state;
    public final Matter matter;
    /** Texture of freshly broken faces. */
    public final TextureAtlasSprite sprite;
    /** Texture of the original top face; differs from {@link #sprite} for turf. */
    public final TextureAtlasSprite top;
    public final boolean tinted;
    public final boolean topTinted;
    public final float red;
    public final float green;
    public final float blue;

    private BlockLook(BlockState state) {
        this.state = state;
        this.matter = Materials.of(state).matter();
        BlockStateModel model = Minecraft.getInstance().getBlockRenderer().getBlockModel(state);
        this.sprite = model.particleIcon();
        TextureAtlasSprite found = this.sprite;
        boolean foundTint = false;
        boolean anyTint = false;
        List<BlockModelPart> parts = model.collectParts(RandomSource.create(42L));
        for (BlockModelPart part : parts) {
            for (BakedQuad q : part.getQuads(Direction.UP)) {
                found = q.sprite();
                foundTint = q.isTinted();
            }
            for (BakedQuad q : part.getQuads(null)) {
                anyTint |= q.isTinted();
            }
        }
        this.top = found;
        this.topTinted = foundTint;
        this.tinted = this.matter.isVegetation() && (foundTint || anyTint);
        float[] c = average(this.sprite);
        this.red = c[0];
        this.green = c[1];
        this.blue = c[2];
    }

    public static BlockLook of(BlockState state) {
        return CACHE.computeIfAbsent(state, BlockLook::new);
    }

    /** Sprites are re-stitched on resource reload. */
    public static void clear() {
        CACHE.clear();
    }

    public int tint(Level level, BlockPos pos) {
        return this.tinted || this.topTinted ? Minecraft.getInstance().getBlockColors().getColor(this.state, level, pos, 0) | 0xFF000000 : -1;
    }

    /** Airborne dust reads lighter and greyer than the solid it came from. */
    public float[] dustColour(int tint, float[] out) {
        float r = this.red;
        float g = this.green;
        float b = this.blue;
        if (this.tinted) {
            r *= (tint >> 16 & 255) / 255f;
            g *= (tint >> 8 & 255) / 255f;
            b *= (tint & 255) / 255f;
        }
        if (this.tinted || this.matter.isVegetation()) {
            // Green matter does not turn into green dust. What rises from it is mostly the soil it grew in.
            r = r * 0.2f + 0.42f;
            g = g * 0.2f + 0.30f;
            b = b * 0.2f + 0.21f;
        }
        float grey = r * 0.3f + g * 0.59f + b * 0.11f;
        float fade = this.matter.isEarth() ? 0.14f : 0.34f;
        float lift = this.matter.isEarth() ? 0.10f : 0.17f;
        out[0] = Math.min((r + (grey - r) * fade) * 1.06f + lift, 1f);
        out[1] = Math.min((g + (grey - g) * fade) * 1.05f + lift * 0.96f, 1f);
        out[2] = Math.min((b + (grey - b) * fade) * 1.03f + lift * 0.90f, 1f);
        return out;
    }

    private static float[] average(TextureAtlasSprite sprite) {
        NativeImage image = ((SpriteContentsAccessor) sprite.contents()).upheaval$getOriginalImage();
        int w = Math.min(sprite.contents().width(), image.getWidth());
        int h = Math.min(sprite.contents().height(), image.getHeight());
        double r = 0;
        double g = 0;
        double b = 0;
        double n = 0;
        int step = Math.max(1, w / 32);
        for (int y = 0; y < h; y += step) {
            for (int x = 0; x < w; x += step) {
                int argb = image.getPixel(x, y);
                double a = (argb >>> 24) / 255.0;
                r += (argb >> 16 & 255) * a;
                g += (argb >> 8 & 255) * a;
                b += (argb & 255) * a;
                n += a;
            }
        }
        if (n < 0.5) {
            return new float[] {0.5f, 0.5f, 0.5f};
        }
        return new float[] {(float) (r / n / 255), (float) (g / n / 255), (float) (b / n / 255)};
    }
}
