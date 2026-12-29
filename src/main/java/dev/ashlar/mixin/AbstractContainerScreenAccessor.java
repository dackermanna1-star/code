package dev.ashlar.mixin;

import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.world.inventory.Slot;

@Mixin(AbstractContainerScreen.class)
public interface AbstractContainerScreenAccessor {
	@Accessor("leftPos")
	int ashlar$left();

	@Accessor("topPos")
	int ashlar$top();

	@Accessor("imageWidth")
	int ashlar$imageWidth();

	@Accessor("imageHeight")
	int ashlar$imageHeight();

	@Accessor("hoveredSlot")
	@Nullable Slot ashlar$hoveredSlot();
}
