package dev.ashlar.gametest;

import java.util.Arrays;
import java.util.function.Consumer;

import dev.ashlar.Ashlar;
import dev.ashlar.config.AshlarConfig;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.render.state.GuiRenderState;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;

/**
 * Compares the CPU time for preparing a frame of the interface with and without the mod.
 *
 * <p>This is the part that runs on the render thread every frame. It does not measure the GPU, and
 * the numbers are only comparable with each other, not between machines.
 */
final class HudBenchmark {
	private static final int WARM_UP = 3000;
	private static final int ROUNDS = 15;
	private static final int FRAMES = 200;

	private final ClientGameTestContext context;

	HudBenchmark(ClientGameTestContext context) {
		this.context = context;
	}

	void run() {
		this.context.runOnClient(minecraft -> {
			int[] pieces = this.count(minecraft);
			double[] hud = this.compare(minecraft, graphics -> minecraft.gui.render(graphics, DeltaTracker.ONE));
			InventoryScreen screen = new InventoryScreen(minecraft.player);
			minecraft.setScreen(screen);
			double[] inventory = this.compare(minecraft, graphics -> screen.renderWithTooltipAndSubtitles(graphics, 10, 10, 1.0F));
			minecraft.setScreen(null);
			Ashlar.LOGGER.info(String.format("BENCHMARK HUD: original %.1f µs, Ashlar %.1f µs per frame; %d and %d drawn pieces", hud[0], hud[1], pieces[0], pieces[1]));
			Ashlar.LOGGER.info(String.format("BENCHMARK inventory: original %.1f µs, Ashlar %.1f µs per frame", inventory[0], inventory[1]));
		});
	}

	/** The number of separately sorted and submitted pieces, which is what the renderer has to work through. */
	private int[] count(Minecraft minecraft) {
		int[] counts = new int[2];

		for (int variant = 0; variant < 2; variant++) {
			this.use(variant == 1);
			GuiRenderState state = new GuiRenderState();
			minecraft.gui.render(new GuiGraphics(minecraft, state, 0, 0), DeltaTracker.ONE);
			int index = variant;
			state.forEachElement(element -> counts[index]++, GuiRenderState.TraverseRange.ALL);
		}

		return counts;
	}

	private double[] compare(Minecraft minecraft, Consumer<GuiGraphics> frame) {
		GuiRenderState state = new GuiRenderState();
		double[][] samples = new double[2][ROUNDS];

		for (int variant = 0; variant < 2; variant++) {
			this.use(variant == 1);
			this.draw(minecraft, state, frame, WARM_UP);
		}

		// Alternating rounds spread any background noise over both variants.
		for (int round = 0; round < ROUNDS; round++) {
			for (int variant = 0; variant < 2; variant++) {
				this.use(variant == 1);
				this.draw(minecraft, state, frame, 20);
				samples[variant][round] = this.draw(minecraft, state, frame, FRAMES);
			}
		}

		Arrays.sort(samples[0]);
		Arrays.sort(samples[1]);
		return new double[] {samples[0][ROUNDS / 2], samples[1][ROUNDS / 2]};
	}

	private void use(boolean mod) {
		AshlarConfig.HUD.set(mod);
		AshlarConfig.STYLE_WIDGETS.set(mod);
		AshlarConfig.STYLE_CONTAINERS.set(mod);
	}

	/** @return microseconds per frame */
	private double draw(Minecraft minecraft, GuiRenderState state, Consumer<GuiGraphics> frame, int frames) {
		long start = System.nanoTime();

		for (int i = 0; i < frames; i++) {
			state.reset();
			frame.accept(new GuiGraphics(minecraft, state, 0, 0));
		}

		return (System.nanoTime() - start) / 1000.0 / frames;
	}
}
