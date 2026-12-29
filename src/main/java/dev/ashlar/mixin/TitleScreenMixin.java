package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.realmsclient.gui.screens.RealmsNotificationsScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

import dev.ashlar.screen.LayoutHolder;
import dev.ashlar.screen.MenuColumn;
import dev.ashlar.screen.TitleMenu;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.LogoRenderer;
import net.minecraft.client.gui.components.SplashRenderer;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;

/** Moves the title screen's logo, splash and captions to match the navigation column. */
@Mixin(TitleScreen.class)
abstract class TitleScreenMixin extends Screen implements LayoutHolder {
	private TitleScreenMixin() {
		super(null);
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/screens/TitleScreen;renderPanorama(Lnet/minecraft/client/gui/GuiGraphics;F)V"))
	private void ashlar$addVeil(TitleScreen self, GuiGraphics graphics, float partialTick, Operation<Void> original) {
		original.call(self, graphics, partialTick);
		MenuColumn column = this.ashlar$column();

		if (column != null) {
			column.drawVeil(graphics, 1.0F);
		}
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/components/LogoRenderer;renderLogo(Lnet/minecraft/client/gui/GuiGraphics;IF)V"))
	private void ashlar$moveLogo(LogoRenderer logo, GuiGraphics graphics, int width, float alpha, Operation<Void> original) {
		MenuColumn column = this.ashlar$column();

		if (column == null) {
			original.call(logo, graphics, width, alpha);
		} else {
			TitleMenu.drawLogo(graphics, column, width, () -> original.call(logo, graphics, width, alpha));
		}
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/components/SplashRenderer;render(Lnet/minecraft/client/gui/GuiGraphics;ILnet/minecraft/client/gui/Font;F)V"))
	private void ashlar$moveSplash(SplashRenderer splash, GuiGraphics graphics, int width, Font font, float alpha, Operation<Void> original) {
		MenuColumn column = this.ashlar$column();

		if (column == null) {
			original.call(splash, graphics, width, font, alpha);
		} else {
			TitleMenu.drawSplash(graphics, column, ((SplashRendererAccessor) splash).ashlar$text(), alpha);
		}
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/GuiGraphics;drawString(Lnet/minecraft/client/gui/Font;Ljava/lang/String;III)V"))
	private void ashlar$moveVersion(GuiGraphics graphics, Font font, String version, int x, int y, int color, Operation<Void> original) {
		if (this.ashlar$column() == null) {
			original.call(graphics, font, version, x, y, color);
		} else {
			TitleMenu.drawVersion(graphics, font, version, this.width, this.height, color);
		}
	}

	@WrapOperation(method = "render", at = @At(value = "INVOKE", target = "Lcom/mojang/realmsclient/gui/screens/RealmsNotificationsScreen;render(Lnet/minecraft/client/gui/GuiGraphics;IIF)V"))
	private void ashlar$moveRealmsIcons(RealmsNotificationsScreen icons, GuiGraphics graphics, int mouseX, int mouseY, float partialTick, Operation<Void> original) {
		graphics.pose().pushMatrix();

		if (this.ashlar$column() != null) {
			TitleMenu.alignRealmsIcons(graphics, (TitleScreen) (Object) this);
		}

		original.call(icons, graphics, mouseX, mouseY, partialTick);
		graphics.pose().popMatrix();
	}
}
