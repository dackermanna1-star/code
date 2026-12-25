package net.alicemod.util;

import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;

/** Plain lower-case English names for things she mentions, taken from their ids. */
public final class Names {
	private Names() {
	}

	private static String words(String path) {
		return path.substring(path.lastIndexOf('/') + 1).replace('_', ' ');
	}

	public static String of(EntityType<?> type) {
		return words(BuiltInRegistries.ENTITY_TYPE.getKey(type).getPath());
	}

	public static String of(Item item) {
		return words(BuiltInRegistries.ITEM.getKey(item).getPath());
	}

	public static String of(ItemStack stack) {
		return of(stack.getItem());
	}

	public static String of(Block block) {
		return words(BuiltInRegistries.BLOCK.getKey(block).getPath());
	}

	public static String biome(Holder<Biome> biome) {
		return biome.unwrapKey().map(key -> switch (key.identifier().getPath()) {
			case "windswept_hills" -> "windswept hills";
			case "old_growth_pine_taiga", "old_growth_spruce_taiga" -> "old taiga";
			case "old_growth_birch_forest" -> "tall birch forest";
			default -> words(key.identifier().getPath());
		}).orElse("strange land");
	}

	/** "village_plains" and friends are all just a village to her. */
	public static String structure(String path) {
		if (path.startsWith("village")) {
			return "village";
		}
		if (path.startsWith("ruined_portal")) {
			return "ruined portal";
		}
		if (path.startsWith("mineshaft")) {
			return "abandoned mineshaft";
		}
		if (path.startsWith("shipwreck")) {
			return "shipwreck";
		}
		if (path.startsWith("ocean_ruin")) {
			return "sunken ruin";
		}
		return switch (path) {
			case "monument" -> "ocean monument";
			case "fortress" -> "nether fortress";
			case "mansion" -> "woodland mansion";
			case "swamp_hut" -> "witch hut";
			default -> words(path);
		};
	}

	/** Compass direction from one point to another, as she would say it. */
	public static String direction(double dx, double dz) {
		String[] names = {"south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"};
		double angle = Math.toDegrees(Math.atan2(-dx, dz));
		return names[Math.floorMod((int) Math.round(angle / 45.0), 8)];
	}
}
