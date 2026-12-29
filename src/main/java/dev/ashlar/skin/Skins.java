package dev.ashlar.skin;

import java.util.HashMap;
import java.util.Map;
import java.util.function.BooleanSupplier;

import com.mojang.blaze3d.pipeline.RenderPipeline;

import dev.ashlar.draw.Canvas;
import dev.ashlar.theme.Colors;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;

/**
 * Maps vanilla GUI sprites and textures to painters.
 *
 * <p>Restyling at this level means every vanilla screen keeps its own code, widgets and behaviour,
 * and modded screens built from vanilla sprites match automatically. Anything without a painter is
 * drawn by the game as usual.
 *
 * <p>Sprites that a <em>server</em> resource pack replaces are left alone: servers build custom
 * interfaces that way, for example by making boss bars invisible.
 */
public final class Skins {
	private static final class Entry<P> {
		private final P painter;
		private final BooleanSupplier enabled;
		private boolean replacedByServer;

		private Entry(P painter, BooleanSupplier enabled) {
			this.painter = painter;
			this.enabled = enabled;
		}

		private boolean applies() {
			return !this.replacedByServer && this.enabled.getAsBoolean();
		}
	}

	/** How far full-screen surfaces extend beyond the screen, so that opening motion never uncovers an edge. */
	public static final int OVERSCAN = 8;

	private static final Map<Identifier, Entry<SpritePainter>> SPRITES = new HashMap<>();
	private static final Map<Identifier, Entry<TexturePainter>> TEXTURES = new HashMap<>();

	private Skins() {
	}

	/** Registers all painters. */
	public static void bootstrap() {
		WidgetSkin.register();
		MenuSkin.register();
		OverlaySkin.register();
		ContainerSkin.register();
		HudSkin.register();
	}

	static void sprite(String path, BooleanSupplier enabled, SpritePainter painter) {
		SPRITES.put(Identifier.withDefaultNamespace(path), new Entry<>(painter, enabled));
	}

	static void texture(String path, BooleanSupplier enabled, TexturePainter painter) {
		TEXTURES.put(Identifier.withDefaultNamespace("textures/gui/" + path + ".png"), new Entry<>(painter, enabled));
	}

	/** Re-examines which images come from a server pack. Called after every resource reload. */
	public static void inspectPacks(ResourceManager resources) {
		SPRITES.forEach((id, entry) -> entry.replacedByServer = isFromServer(resources, id.withPath(path -> "textures/gui/sprites/" + path + ".png")));
		TEXTURES.forEach((id, entry) -> entry.replacedByServer = isFromServer(resources, id));
	}

	private static boolean isFromServer(ResourceManager resources, Identifier file) {
		return resources.getResource(file).map(Resource::sourcePackId).filter(pack -> pack.startsWith("server/")).isPresent();
	}

	public static boolean paintsTexture(Identifier id) {
		Entry<TexturePainter> entry = TEXTURES.get(id);
		return entry != null && entry.applies();
	}

	/** @return true if the sprite was drawn here and vanilla must not draw it */
	public static boolean drawSprite(GuiGraphics graphics, RenderPipeline pipeline, Identifier id, int x, int y, int width, int height, int color) {
		Entry<SpritePainter> entry = pipeline == RenderPipelines.GUI_TEXTURED ? SPRITES.get(id) : null;

		if (entry == null || !entry.applies()) {
			return false;
		}

		try (Canvas canvas = Canvas.on(graphics).alpha(Colors.alpha(color) / 255.0F)) {
			entry.painter.paint(canvas, x, y, width, height);
		}

		return true;
	}

	/** @return true if the partial sprite was drawn here and vanilla must not draw it */
	public static boolean drawSpritePart(GuiGraphics graphics, RenderPipeline pipeline, Identifier id, int spriteWidth, int spriteHeight, int u, int v,
			int x, int y, int width, int height, int color) {
		Entry<SpritePainter> entry = pipeline == RenderPipelines.GUI_TEXTURED ? SPRITES.get(id) : null;

		if (entry == null || !entry.applies()) {
			return false;
		}

		try (Canvas canvas = Canvas.on(graphics).alpha(Colors.alpha(color) / 255.0F)) {
			entry.painter.paintPart(canvas, spriteWidth, spriteHeight, u, v, x, y, width, height);
		}

		return true;
	}

	/** @return true if the texture was drawn here and vanilla must not draw it */
	public static boolean drawTexture(GuiGraphics graphics, RenderPipeline pipeline, Identifier id, int x, int y, float u, float v, int width, int height, int color) {
		Entry<TexturePainter> entry = pipeline == RenderPipelines.GUI_TEXTURED ? TEXTURES.get(id) : null;

		if (entry == null || !entry.applies()) {
			return false;
		}

		try (Canvas canvas = Canvas.on(graphics).alpha(Colors.alpha(color) / 255.0F)) {
			return entry.painter.paint(canvas, x, y, u, v, width, height);
		}
	}
}
