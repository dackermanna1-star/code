package com.casinocraft.client.render;

import com.casinocraft.CasinoCraft;
import net.minecraft.resources.Identifier;

/** Regions of {@code textures/entity/machine_parts.png}, as laid out by {@code tools/assets/textures.py}. */
final class PartsAtlas {
	static final Identifier TEXTURE = CasinoCraft.id("textures/entity/machine_parts.png");
	private static final int SIZE = 256;

	static final Sprite COIN_FACE = region(0, 0, 64, 64);
	static final Sprite TOKEN_FACE = region(64, 0, 64, 64);
	static final Sprite JACKPOT_FACE = region(128, 0, 64, 64);
	static final Sprite[] CHIP_FACES = row(5, 0, 64, 48, 48);
	static final Sprite[] CHIP_EDGES = row(5, 0, 112, 48, 8);
	static final Sprite COIN_EDGE = region(0, 120, 64, 8);
	static final Sprite TOKEN_EDGE = region(64, 120, 64, 8);
	static final Sprite JACKPOT_EDGE = region(128, 120, 64, 8);

	static final Sprite GOLD = swatch(0);
	static final Sprite CHROME = swatch(1);
	static final Sprite RED = swatch(2);
	static final Sprite WOOD = swatch(3);
	static final Sprite WHITE = swatch(4);
	static final Sprite BLACK = swatch(5);
	static final Sprite EMERALD = region(0, 160, 64, 64);
	static final Sprite DIAMOND = region(64, 160, 64, 64);
	static final Sprite SHELF = region(128, 160, 60, 64);
	static final Sprite HAZARD = region(192, 160, 64, 16);
	/** Pure white, for shapes that take their colour from the vertices. */
	static final Sprite PLAIN = new Sprite(224F / SIZE, 184F / SIZE, 224F / SIZE, 184F / SIZE);

	private PartsAtlas() {
	}

	private static Sprite region(int x, int y, int width, int height) {
		return Sprite.of(x, y, width, height, SIZE);
	}

	/** Swatches are read half a pixel inside, so filtering never picks up a neighbour. */
	private static Sprite swatch(int index) {
		return new Sprite((index * 32 + 1F) / SIZE, 129F / SIZE, (index * 32 + 31F) / SIZE, 159F / SIZE);
	}

	private static Sprite[] row(int count, int x, int y, int width, int height) {
		Sprite[] sprites = new Sprite[count];
		for (int i = 0; i < count; i++) {
			sprites[i] = region(x + i * width, y, width, height);
		}
		return sprites;
	}
}
