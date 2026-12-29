package dev.ashlar.screen;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import net.minecraft.SharedConstants;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.Bootstrap;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class ContainerSearchTest {
	@BeforeAll
	static void startRegistries() {
		SharedConstants.tryDetectVersion();
		Bootstrap.bootStrap();
	}

	@Test
	void matchesNameAndId() {
		ItemStack carrot = new ItemStack(Items.GOLDEN_CARROT);
		assertTrue(ContainerSearch.matches(carrot, "golden_car"));
		assertTrue(ContainerSearch.matches(carrot, "minecraft:golden"));
		assertFalse(ContainerSearch.matches(carrot, "iron"));
		assertFalse(ContainerSearch.matches(ItemStack.EMPTY, "air"));
	}

	@Test
	void matchesCustomNamesIgnoringCase() {
		ItemStack sword = new ItemStack(Items.IRON_SWORD);
		sword.set(DataComponents.CUSTOM_NAME, Component.literal("Old Reliable"));
		assertTrue(ContainerSearch.matches(sword, "reliable"));
		assertTrue(ContainerSearch.matches(sword, "iron_sword"), "renamed items are still found by type");
	}
}
