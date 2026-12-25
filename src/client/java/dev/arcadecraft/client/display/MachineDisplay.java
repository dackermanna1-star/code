package dev.arcadecraft.client.display;

import com.mojang.blaze3d.platform.NativeImage;
import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.client.game.ClientSessions;
import dev.arcadecraft.sim.PixelCanvas;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Util;

/** A live screen or LED panel on a machine: a software canvas uploaded to its own texture. */
public abstract class MachineDisplay<T extends MachineBlockEntity> implements AutoCloseable {
	protected static final int LED_RED = 0xFFFF4A3C;
	protected static final int LED_AMBER = 0xFFFFC040;
	protected static final int LED_GREEN = 0xFF58F078;
	protected static final int LED_BLUE = 0xFF6CD0FF;
	private static final int LED_OFF = 0xFF0A080C;
	private static int nextId;

	protected final PixelCanvas canvas;
	private final DynamicTexture texture;
	private final Identifier id;
	private final RenderType renderType;
	/** Frames at 60 per second since the display was created; the time base of all screen animations. */
	protected int clock;
	private long lastUsed = Util.getMillis();

	protected MachineDisplay(int width, int height) {
		canvas = new PixelCanvas(width, height);
		id = ArcadeCraft.id("display/" + nextId++);
		texture = new DynamicTexture(id::toString, width, height, false);
		Minecraft.getInstance().getTextureManager().register(id, texture);
		renderType = RenderTypes.text(id);
	}

	/** Draws the current picture. Called at most once per simulation frame. */
	protected abstract void paint(T machine);

	/** Repaints when at least one simulation frame has passed since the last call. */
	public final void refresh(T machine) {
		int frames = ClientSessions.dueFrames();
		if (frames == 0 && clock > 0) {
			return;
		}
		clock += Math.max(1, frames);
		paint(machine);
		NativeImage image = texture.getPixels();
		int[] pixels = canvas.pixels();
		int width = canvas.width();
		for (int i = 0; i < pixels.length; i++) {
			image.setPixel(i % width, i / width, pixels[i]);
		}
		texture.upload();
	}

	public final RenderType renderType() {
		lastUsed = Util.getMillis();
		return renderType;
	}

	final long lastUsed() {
		return lastUsed;
	}

	@Override
	public void close() {
		Minecraft.getInstance().getTextureManager().release(id);
	}

	// --- LED panel helpers ---

	protected final void ledBackground() {
		canvas.clear(LED_OFF);
		// Faint unlit dots make the panel read as an LED matrix.
		for (int y = 1; y < canvas.height(); y += 2) {
			for (int x = y / 2 % 2; x < canvas.width(); x += 2) {
				canvas.pixel(x, y, 0xFF15121A);
			}
		}
	}

	protected final boolean blink(int period) {
		return clock / period % 2 == 0;
	}

	/** Long messages scroll through the panel, short ones are centred. */
	protected final void ledMessage(String text, int y, int color, int scale) {
		int width = PixelCanvas.textWidth(text, scale);
		if (width <= canvas.width()) {
			canvas.textCentered(text, canvas.width() / 2, y, color, scale);
		} else {
			int span = width + canvas.width() / 2;
			int offset = clock / 2 % span;
			canvas.text(text, -offset, y, color, scale);
			canvas.text(text, span - offset, y, color, scale);
		}
	}

	protected static String price(int tokens) {
		return tokens == 0 ? "FREE PLAY" : tokens == 1 ? "1 TOKEN" : tokens + " TOKENS";
	}
}
