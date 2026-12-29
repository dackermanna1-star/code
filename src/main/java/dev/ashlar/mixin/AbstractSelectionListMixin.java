package dev.ashlar.mixin;

import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.skin.MenuSkin;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSelectionList;

/** Row backgrounds of world, server, language and pack lists. */
@Mixin(AbstractSelectionList.class)
abstract class AbstractSelectionListMixin<E extends AbstractSelectionList.Entry<E>> {
	@Shadow
	protected abstract boolean entriesCanBeSelected();

	@Shadow
	public abstract @Nullable E getSelected();

	@Shadow
	protected abstract @Nullable E getHovered();

	@Inject(method = "renderItem", at = @At("HEAD"))
	private void ashlar$hoverRow(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, E entry, CallbackInfo ci) {
		if (AshlarConfig.STYLE_WIDGETS.on() && this.entriesCanBeSelected() && this.getHovered() == entry && this.getSelected() != entry) {
			this.ashlar$row(graphics, entry, false, false);
		}
	}

	@Inject(method = "renderSelection", at = @At("HEAD"), cancellable = true)
	private void ashlar$selectedRow(GuiGraphics graphics, E entry, int outline, CallbackInfo ci) {
		if (AshlarConfig.STYLE_WIDGETS.on()) {
			this.ashlar$row(graphics, entry, true, outline == -1);
			ci.cancel();
		}
	}

	private void ashlar$row(GuiGraphics graphics, E entry, boolean selected, boolean focused) {
		try (Canvas canvas = Canvas.on(graphics)) {
			MenuSkin.listRow(canvas, entry.getX(), entry.getY(), entry.getWidth(), entry.getHeight(), selected, focused);
		}
	}
}
