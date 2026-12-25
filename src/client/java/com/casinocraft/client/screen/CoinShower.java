package com.casinocraft.client.screen;

import com.casinocraft.CasinoCraft;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;
import net.minecraft.util.RandomSource;

/** Coins raining over the interface after a big win. */
final class CoinShower {
	private static final Identifier COIN = CasinoCraft.id("textures/item/casino_coin.png");
	private static final int MAX_COINS = 160;

	private static final class Coin {
		private double x;
		private double y;
		private double previousX;
		private double previousY;
		private double speedX;
		private double speedY;
		private double spin;
		private double angle;
		private double size;
	}

	private final List<Coin> coins = new ArrayList<>();
	private final RandomSource random = RandomSource.create();
	private int remaining;

	void start(int amount) {
		this.remaining = amount;
	}

	void tick(int width, int height) {
		for (int i = 0; i < 4 && this.remaining > 0 && this.coins.size() < MAX_COINS; i++, this.remaining--) {
			Coin coin = new Coin();
			coin.x = this.random.nextDouble() * width;
			coin.y = -20 - this.random.nextDouble() * 30;
			coin.previousX = coin.x;
			coin.previousY = coin.y;
			coin.speedX = (this.random.nextDouble() - 0.5) * 2;
			coin.speedY = 2 + this.random.nextDouble() * 3;
			coin.spin = 0.2 + this.random.nextDouble() * 0.35;
			coin.angle = this.random.nextDouble() * 6;
			coin.size = 10 + this.random.nextDouble() * 10;
			this.coins.add(coin);
		}
		this.coins.removeIf(coin -> {
			coin.previousX = coin.x;
			coin.previousY = coin.y;
			coin.speedY += 0.35;
			coin.x += coin.speedX;
			coin.y += coin.speedY;
			coin.angle += coin.spin;
			return coin.y > height + 40;
		});
	}

	void render(GuiGraphics graphics, float partialTick) {
		for (Coin coin : this.coins) {
			double x = coin.previousX + (coin.x - coin.previousX) * partialTick;
			double y = coin.previousY + (coin.y - coin.previousY) * partialTick;
			// Squeezing the picture makes it look as if the coin tumbles.
			float squeeze = (float) Math.max(Math.abs(Math.cos(coin.angle + coin.spin * partialTick)), 0.12);
			float scale = (float) coin.size / 32;
			graphics.pose().pushMatrix();
			graphics.pose().translate((float) x, (float) y);
			graphics.pose().scale(scale * squeeze, scale);
			graphics.blit(RenderPipelines.GUI_TEXTURED, COIN, -16, -16, 0, 0, 32, 32, 32, 32);
			graphics.pose().popMatrix();
		}
	}
}
