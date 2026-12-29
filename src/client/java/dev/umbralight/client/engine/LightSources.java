package dev.umbralight.client.engine;

import java.io.IOException;
import java.io.Reader;
import java.util.HashMap;
import java.util.Map;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.tags.TagKey;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;

/**
 * Colour, strength and flicker of everything that emits light. Read from {@code assets/umbralight/light_sources.json} in
 * every resource pack, so packs and other mods can add or change entries.
 */
public final class LightSources {
	/** @param flicker 0 for steady lamps, 1 for an open flame */
	public record Emission(float red, float green, float blue, float strength, float flicker) {
		static final Emission DEFAULT = new Emission(1.0F, 0.62F, 0.34F, 1.0F, 0.0F);

		public float range() {
			return Mth.clamp(4.0F + this.strength * 6.5F, 4.0F, 15.9F);
		}

		Emission scaled(float factor) {
			return new Emission(this.red, this.green, this.blue, this.strength * factor, this.flicker);
		}
	}

	private record ItemLight(int level, Emission emission, boolean waterproof) {
	}

	private static final Identifier FILE = Umbralight.id("light_sources.json");
	private static volatile LightSources current = new LightSources(Map.of(), Map.of(), Map.of(), Map.of());

	private final Map<Block, Emission> blocks;
	private final Map<TagKey<Block>, Emission> tags;
	private final Map<Item, ItemLight> items;
	private final Map<EntityType<?>, Emission> entities;

	private LightSources(Map<Block, Emission> blocks, Map<TagKey<Block>, Emission> tags, Map<Item, ItemLight> items, Map<EntityType<?>, Emission> entities) {
		this.blocks = blocks;
		this.tags = tags;
		this.items = items;
		this.entities = entities;
	}

	public static LightSources get() {
		return current;
	}

	/** Strength of a light with the given vanilla level: near-quadratic, like the energy of a real light. */
	public static float strengthOf(int level) {
		float x = level / 14.0F;
		return 2.5F * x * x;
	}

	/** Light given off by a placed block, or null if it is dark. Safe to call from the light baker thread. */
	public @Nullable Emission ofBlock(BlockState state) {
		int level = state.getLightEmission();
		if (level <= 0) {
			return null;
		}
		return this.style(state).scaled(strengthOf(level));
	}

	private Emission style(BlockState state) {
		Emission byBlock = this.blocks.get(state.getBlock());
		if (byBlock != null) {
			return byBlock;
		}
		for (Map.Entry<TagKey<Block>, Emission> entry : this.tags.entrySet()) {
			if (state.is(entry.getKey())) {
				return entry.getValue();
			}
		}
		return Emission.DEFAULT;
	}

	/** Light given off by an item that is held, dropped or framed, or null if it is dark. */
	public @Nullable Emission ofItem(ItemStack stack, boolean submerged) {
		if (stack.isEmpty()) {
			return null;
		}
		ItemLight light = this.items.get(stack.getItem());
		if (light != null) {
			return submerged && !light.waterproof ? null : light.emission.scaled(strengthOf(light.level));
		}
		if (stack.getItem() instanceof BlockItem blockItem) {
			Emission emission = this.ofBlock(blockItem.getBlock().defaultBlockState());
			return emission != null && submerged && emission.flicker > 0.5F ? null : emission;
		}
		return null;
	}

	/** Light that every entity of a type gives off, or null if it is dark. */
	public @Nullable Emission ofEntity(EntityType<?> type) {
		return this.entities.get(type);
	}

	public Emission fire() {
		return this.blocks.getOrDefault(Blocks.FIRE, Emission.DEFAULT);
	}

	public static void reload(ResourceManager resources) {
		Map<Block, Emission> blocks = new HashMap<>();
		Map<TagKey<Block>, Emission> tags = new HashMap<>();
		Map<Item, ItemLight> items = new HashMap<>();
		Map<EntityType<?>, Emission> entities = new HashMap<>();
		// Lowest priority pack first, so higher ones override single entries.
		for (Resource resource : resources.getResourceStack(FILE)) {
			try (Reader reader = resource.openAsReader()) {
				JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();
				if (root.has("blocks")) {
					readBlocks(root.getAsJsonObject("blocks"), blocks, tags);
				}
				if (root.has("items")) {
					readItems(root.getAsJsonObject("items"), items);
				}
				if (root.has("entities")) {
					readEntities(root.getAsJsonObject("entities"), entities);
				}
			} catch (IOException | RuntimeException e) {
				Umbralight.LOGGER.warn("Ignoring invalid light sources in pack {}: {}", resource.sourcePackId(), e.toString());
			}
		}
		current = new LightSources(Map.copyOf(blocks), Map.copyOf(tags), Map.copyOf(items), Map.copyOf(entities));
	}

	private static void readBlocks(JsonObject json, Map<Block, Emission> blocks, Map<TagKey<Block>, Emission> tags) {
		for (Map.Entry<String, JsonElement> entry : json.entrySet()) {
			Emission emission = readEmission(entry.getValue().getAsJsonObject());
			String name = entry.getKey();
			if (name.startsWith("#")) {
				Identifier id = Identifier.tryParse(name.substring(1));
				if (id != null) {
					tags.put(TagKey.create(Registries.BLOCK, id), emission);
				}
			} else {
				Identifier id = Identifier.tryParse(name);
				if (id != null) {
					BuiltInRegistries.BLOCK.getOptional(id).ifPresent(block -> blocks.put(block, emission));
				}
			}
		}
	}

	private static void readItems(JsonObject json, Map<Item, ItemLight> items) {
		for (Map.Entry<String, JsonElement> entry : json.entrySet()) {
			JsonObject value = entry.getValue().getAsJsonObject();
			ItemLight light = new ItemLight(
				value.get("level").getAsInt(), readEmission(value), value.has("waterproof") && value.get("waterproof").getAsBoolean()
			);
			Identifier id = Identifier.tryParse(entry.getKey());
			if (id != null) {
				BuiltInRegistries.ITEM.getOptional(id).ifPresent(item -> items.put(item, light));
			}
		}
	}

	private static void readEntities(JsonObject json, Map<EntityType<?>, Emission> entities) {
		for (Map.Entry<String, JsonElement> entry : json.entrySet()) {
			JsonObject value = entry.getValue().getAsJsonObject();
			Emission emission = readEmission(value).scaled(strengthOf(value.get("level").getAsInt()));
			Identifier id = Identifier.tryParse(entry.getKey());
			if (id != null) {
				BuiltInRegistries.ENTITY_TYPE.getOptional(id).ifPresent(type -> entities.put(type, emission));
			}
		}
	}

	private static Emission readEmission(JsonObject json) {
		int rgb = Integer.parseInt(json.get("color").getAsString().substring(1), 16);
		float strength = json.has("strength") ? json.get("strength").getAsFloat() : 1.0F;
		float flicker = json.has("flicker") ? json.get("flicker").getAsFloat() : 0.0F;
		return new Emission(linear(rgb >> 16 & 255), linear(rgb >> 8 & 255), linear(rgb & 255), strength, flicker);
	}

	private static float linear(int channel) {
		return (float) Math.pow(channel / 255.0F, 2.2);
	}
}
