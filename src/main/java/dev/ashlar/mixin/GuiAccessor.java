package dev.ashlar.mixin;

import org.apache.commons.lang3.tuple.Pair;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.contextualbar.ContextualBarRenderer;
import net.minecraft.world.item.ItemStack;

/** Read-only view of the timers and state the vanilla HUD maintains. */
@Mixin(Gui.class)
public interface GuiAccessor {
	@Accessor("contextualInfoBar")
	Pair<?, ContextualBarRenderer> ashlar$infoBar();

	@Accessor("toolHighlightTimer")
	int ashlar$itemNameTimer();

	@Accessor("lastToolHighlight")
	ItemStack ashlar$itemNameStack();
}
