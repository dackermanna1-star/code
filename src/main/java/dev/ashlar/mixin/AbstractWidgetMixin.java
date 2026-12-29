package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.anim.Spring;
import dev.ashlar.widget.StyledWidget;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetLabels;
import dev.ashlar.widget.WidgetStyle;
import dev.ashlar.widget.WidgetStyles;
import net.minecraft.client.gui.ActiveTextCollector;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.network.chat.Component;

/** Gives every widget an animated hover state and a presentation style. */
@Mixin(AbstractWidget.class)
abstract class AbstractWidgetMixin implements StyledWidget {
	@Shadow
	public boolean active;
	@Shadow
	public boolean visible;
	@Shadow
	protected Component message;

	@Unique
	private final Spring ashlar$hover = new Spring(45.0F);
	@Unique
	private final Spring ashlar$toggle = new Spring(45.0F, -1.0F);
	@Unique
	private @Nullable WidgetStyle ashlar$style;
	@Unique
	private @Nullable WidgetStyle ashlar$derived;
	@Unique
	private @Nullable Component ashlar$derivedFrom;

	@Shadow
	public abstract boolean isHoveredOrFocused();

	@Override
	public float ashlar$emphasis() {
		return this.ashlar$hover.get();
	}

	@Override
	public float ashlar$toggle(boolean on) {
		float target = on ? 1.0F : 0.0F;

		if (this.ashlar$toggle.get() < 0.0F) {
			this.ashlar$toggle.snap(target);
		}

		return this.ashlar$toggle.towards(target);
	}

	@Override
	public WidgetStyle ashlar$style() {
		if (this.ashlar$style != null) {
			return this.ashlar$style;
		}

		if (this.ashlar$derived == null || this.ashlar$derivedFrom != this.message) {
			this.ashlar$derived = WidgetStyles.derive(this.message);
			this.ashlar$derivedFrom = this.message;
		}

		return this.ashlar$derived;
	}

	@Override
	public void ashlar$setStyle(@Nullable WidgetStyle style) {
		this.ashlar$style = style;
	}

	@WrapMethod(method = "render")
	private void ashlar$trackWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, Operation<Void> original) {
		if (!this.visible) {
			return;
		}

		AbstractWidget previous = WidgetContext.enter((AbstractWidget) (Object) this, graphics);

		try {
			original.call(graphics, mouseX, mouseY, partialTick);
			this.ashlar$hover.towards(this.active && this.isHoveredOrFocused() ? 1.0F : 0.0F);
		} finally {
			WidgetContext.leave(previous);
		}
	}

	@Inject(method = "renderScrollingStringOverContents", at = @At("HEAD"), cancellable = true)
	private void ashlar$drawLabel(ActiveTextCollector collector, Component label, int margin, CallbackInfo ci) {
		if (WidgetLabels.draw((AbstractWidget) (Object) this, this.active ? label : this.message, margin)) {
			ci.cancel();
		}
	}
}
