package dev.ashlar.hud;

import dev.ashlar.draw.Canvas;
import dev.ashlar.theme.Colors;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.EntityType;

/** Stand-in for a boss bar in the HUD editor; uses the same sprites as the real one. */
final class BossBarSample {
	private static final Identifier BACKGROUND = Identifier.withDefaultNamespace("boss_bar/purple_background");
	private static final Identifier PROGRESS = Identifier.withDefaultNamespace("boss_bar/purple_progress");

	private BossBarSample() {
	}

	static void draw(Canvas canvas, Font font) {
		Component name = EntityType.ENDER_DRAGON.getDescription();
		canvas.text(name.getVisualOrderText(), (182 - font.width(name)) / 2, 0, Colors.WHITE, true);
		canvas.flush();
		canvas.graphics().blitSprite(RenderPipelines.GUI_TEXTURED, BACKGROUND, 182, 5, 0, 0, 0, 9, 182, 5);
		canvas.graphics().blitSprite(RenderPipelines.GUI_TEXTURED, PROGRESS, 182, 5, 0, 0, 0, 9, 120, 5);
	}
}
