package dev.fullstop;

import dev.fullstop.entity.RunOnEntity;
import dev.fullstop.item.SigilItem;
import dev.fullstop.item.UnfinishedSentenceItem;
import java.util.function.Function;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.SpawnEggItem;

public final class ModContent {
	private static final ResourceKey<EntityType<?>> RUN_ON_KEY = ResourceKey.create(Registries.ENTITY_TYPE, FullStop.id("run_on"));
	public static final EntityType<RunOnEntity> RUN_ON = Registry.register(BuiltInRegistries.ENTITY_TYPE, RUN_ON_KEY,
		EntityType.Builder.of(RunOnEntity::new, MobCategory.MONSTER).sized(3.6F, 9.4F).eyeHeight(8.2F).fireImmune().clientTrackingRange(16).updateInterval(2).notInPeaceful().build(RUN_ON_KEY));

	/** Use to become the hero; use again to stop. */
	public static final Item SIGIL = item("sigil", SigilItem::new, new Item.Properties().stacksTo(1).rarity(Rarity.EPIC).fireResistant());
	/** Read aloud to summon the thing that never ends. */
	public static final Item UNFINISHED_SENTENCE = item("unfinished_sentence", UnfinishedSentenceItem::new, new Item.Properties().stacksTo(16).rarity(Rarity.RARE));
	public static final Item RUN_ON_EGG = item("run_on_spawn_egg", SpawnEggItem::new, new Item.Properties().spawnEgg(RUN_ON));

	private ModContent() {
	}

	private static Item item(String name, Function<Item.Properties, Item> factory, Item.Properties props) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, FullStop.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(props.setId(key)));
	}

	static void init() {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, FullStop.id("main"), FabricItemGroup.builder()
			.title(Component.translatable("itemGroup.fullstop.main"))
			.icon(() -> new ItemStack(SIGIL))
			.displayItems((params, out) -> {
				out.accept(SIGIL);
				out.accept(UNFINISHED_SENTENCE);
				out.accept(RUN_ON_EGG);
			}).build());
	}
}
