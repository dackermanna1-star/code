package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.anim.Transition;
import dev.ashlar.screen.LayoutHolder;
import dev.ashlar.screen.MenuColumn;
import dev.ashlar.screen.ScreenScope;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.Screen;

@Mixin(Screen.class)
abstract class ScreenMixin implements LayoutHolder {
	@Unique
	private @Nullable HeaderAndFooterLayout ashlar$layout;
	@Unique
	private @Nullable MenuColumn ashlar$column;
	@Unique
	private final Transition ashlar$opening = new Transition(130.0F);

	@Override
	public void ashlar$setLayout(HeaderAndFooterLayout layout) {
		this.ashlar$layout = layout;
	}

	@Override
	public @Nullable HeaderAndFooterLayout ashlar$layout() {
		return this.ashlar$layout;
	}

	@Override
	public void ashlar$setColumn(@Nullable MenuColumn column) {
		this.ashlar$column = column;
	}

	@Override
	public @Nullable MenuColumn ashlar$column() {
		return this.ashlar$column;
	}

	@Override
	public Transition ashlar$opening() {
		return this.ashlar$opening;
	}

	@Inject(method = "added", at = @At("HEAD"))
	private void ashlar$startOpening(CallbackInfo ci) {
		this.ashlar$opening.restart();
	}

	@WrapMethod(method = "init(II)V")
	private void ashlar$measureInit(int width, int height, Operation<Void> original) {
		ScreenScope.measured((Screen) (Object) this, () -> original.call(width, height));
	}

	@WrapMethod(method = "resize")
	private void ashlar$measureResize(int width, int height, Operation<Void> original) {
		ScreenScope.measured((Screen) (Object) this, () -> original.call(width, height));
	}

	@WrapMethod(method = "renderWithTooltipAndSubtitles")
	private void ashlar$scopeRender(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, Operation<Void> original) {
		ScreenScope.rendered((Screen) (Object) this, graphics, this.ashlar$opening.progress(), () -> original.call(graphics, mouseX, mouseY, partialTick));
	}
}
