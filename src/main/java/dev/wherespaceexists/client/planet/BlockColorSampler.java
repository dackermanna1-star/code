package dev.wherespaceexists.client.planet;

import com.mojang.blaze3d.platform.NativeImage;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.client.renderer.block.model.BlockModelPart;
import net.minecraft.client.renderer.texture.SpriteContents;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.Direction;
import net.minecraft.util.ARGB;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.state.BlockState;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The average colour of a block seen from above, measured from the textures actually loaded. Distant land therefore
 * matches nearby blocks under any resource pack. Render thread only.
 */
final class BlockColorSampler {
	/** @param color average texture colour, before any biome tint */
	record TopFace(int color, int tintIndex) {
	}

	private final Map<BlockState, TopFace> faces = new HashMap<>();
	private final Map<SpriteContents, Integer> averages = new HashMap<>();

	TopFace top(BlockState state) {
		TopFace known = this.faces.get(state);
		if (known == null) {
			known = this.measure(state);
			this.faces.put(state, known);
		}
		return known;
	}

	private TopFace measure(BlockState state) {
		var model = Minecraft.getInstance().getBlockRenderer().getBlockModelShaper().getBlockModel(state);
		List<BlockModelPart> parts = model.collectParts(RandomSource.create(42L));
		for (Direction side : new Direction[]{Direction.UP, null}) {
			for (BlockModelPart part : parts) {
				for (BakedQuad quad : part.getQuads(side)) {
					return new TopFace(this.average(quad.sprite()), quad.isTinted() ? quad.tintIndex() : -1);
				}
			}
		}
		return new TopFace(this.average(model.particleIcon()), -1);
	}

	int average(TextureAtlasSprite sprite) {
		return this.averages.computeIfAbsent(sprite.contents(), contents -> {
			NativeImage image = contents.originalImage;
			long red = 0;
			long green = 0;
			long blue = 0;
			long weight = 0;
			for (int y = 0; y < contents.height(); y++) {
				for (int x = 0; x < contents.width(); x++) {
					int pixel = image.getPixel(x, y);
					int alpha = ARGB.alpha(pixel);
					red += (long) ARGB.red(pixel) * alpha;
					green += (long) ARGB.green(pixel) * alpha;
					blue += (long) ARGB.blue(pixel) * alpha;
					weight += alpha;
				}
			}
			return weight == 0 ? 0x808080 : (int) (red / weight) << 16 | (int) (green / weight) << 8 | (int) (blue / weight);
		});
	}

	static int multiply(int a, int b) {
		return (a >> 16 & 255) * (b >> 16 & 255) / 255 << 16 | (a >> 8 & 255) * (b >> 8 & 255) / 255 << 8 | (a & 255) * (b & 255) / 255;
	}

	static int scale(int color, float factor) {
		return Math.min(255, (int) ((color >> 16 & 255) * factor)) << 16 | Math.min(255, (int) ((color >> 8 & 255) * factor)) << 8
				| Math.min(255, (int) ((color & 255) * factor));
	}

	static int mix(int a, int b, float t) {
		int red = (int) ((a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * t);
		int green = (int) ((a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t);
		int blue = (int) ((a & 255) + ((b & 255) - (a & 255)) * t);
		return red << 16 | green << 8 | blue;
	}
}
