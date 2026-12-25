package net.alicemod.world;

import net.alicemod.AliceMod;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.tags.ItemTags;
import net.minecraft.tags.TagKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** What Alice thinks of being given something. The tags can be changed by data packs. */
public enum GiftTaste {
	LOVED(4.0f), LIKED(2.0f), NEUTRAL(0.6f), DISLIKED(0.0f);

	private static final TagKey<Item> LOVED_TAG = TagKey.create(Registries.ITEM, AliceMod.id("gifts/loved"));
	private static final TagKey<Item> LIKED_TAG = TagKey.create(Registries.ITEM, AliceMod.id("gifts/liked"));
	private static final TagKey<Item> DISLIKED_TAG = TagKey.create(Registries.ITEM, AliceMod.id("gifts/disliked"));

	public final float affection;

	GiftTaste(float affection) {
		this.affection = affection;
	}

	public static GiftTaste of(ItemStack stack) {
		if (stack.is(LOVED_TAG) || stack.is(ItemTags.FLOWERS)) {
			return LOVED;
		}
		if (stack.is(DISLIKED_TAG)) {
			return DISLIKED;
		}
		return stack.is(LIKED_TAG) || stack.has(DataComponents.FOOD) ? LIKED : NEUTRAL;
	}

	/** Tools and weapons in hand are usually just in hand, so they are not offered as presents. */
	public static boolean isGift(ItemStack stack) {
		return !stack.isEmpty() && !stack.isDamageableItem() && !stack.is(Items.TORCH) && of(stack) != NEUTRAL;
	}
}
