package dev.crumplezone;

import dev.crumplezone.block.RoadBlocks;
import dev.crumplezone.command.CrumpleCommand;
import dev.crumplezone.item.CarItem;
import dev.crumplezone.item.WinchItem;
import dev.crumplezone.item.WrenchItem;
import dev.crumplezone.net.Payloads;
import dev.crumplezone.vehicle.VehicleCatalog;
import dev.crumplezone.world.BlockPhysics;
import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.CarIndex;
import dev.crumplezone.world.VehiclePhysics;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.event.lifecycle.v1.CommonLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageType;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;

public final class CrumpleZone implements ModInitializer {
	public static final String ID = "crumplezone";
	public static final Logger LOGGER = LoggerFactory.getLogger("Crumple Zone");

	public static final EntityType<CarEntity> CAR = car();
	/** Spawn items by vehicle id. */
	public static final Map<String, Item> CARS = new LinkedHashMap<>();
	public static final Item WRENCH = item("wrench", WrenchItem::new, new Item.Properties().durability(64));
	public static final Item WINCH = item("winch", WinchItem::new, new Item.Properties().stacksTo(1));

	public static final ResourceKey<DamageType> CRASH = ResourceKey.create(Registries.DAMAGE_TYPE, id("crash"));
	public static final ResourceKey<DamageType> RUN_OVER = ResourceKey.create(Registries.DAMAGE_TYPE, id("run_over"));

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	private static EntityType<CarEntity> car() {
		ResourceKey<EntityType<?>> key = ResourceKey.create(Registries.ENTITY_TYPE, id("car"));
		// Motion travels in our own packets, so the vanilla tracker only has to say that the entity exists.
		return Registry.register(BuiltInRegistries.ENTITY_TYPE, key, EntityType.Builder.<CarEntity>of(CarEntity::new, MobCategory.MISC)
				.noLootTable().sized(2.2f, 1.6f).fireImmune().clientTrackingRange(12).updateInterval(Integer.MAX_VALUE).build(key));
	}

	private static <T extends Item> T item(String name, Function<Item.Properties, T> make, Item.Properties p) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, make.apply(p.setId(key)));
	}

	public static DamageSource damage(ServerLevel level, ResourceKey<DamageType> type, Entity car, @Nullable Entity by) {
		return new DamageSource(level.registryAccess().lookupOrThrow(Registries.DAMAGE_TYPE).getOrThrow(type), car, by);
	}

	@Override
	public void onInitialize() {
		Config.load();
		for (VehicleCatalog.Model m : VehicleCatalog.all()) {
			String id = m.spec().id;
			CARS.put(id, item(id, p -> new CarItem(id, p), new Item.Properties().stacksTo(1)));
		}
		RoadBlocks.register();
		Sounds.register();
		Particles.register();
		Payloads.register();

		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, id("main"), FabricItemGroup.builder().title(Component.translatable("itemGroup.crumplezone"))
				.icon(() -> new ItemStack(CARS.get("stiletto"))).displayItems((params, out) -> fillTab(out)).build());

		ServerTickEvents.END_WORLD_TICK.register(level -> VehiclePhysics.of(level).tick());
		ServerLifecycleEvents.SERVER_STOPPED.register(s -> {
			VehiclePhysics.forget();
			CarIndex.clear(false);
		});
		CommonLifecycleEvents.TAGS_LOADED.register((registries, client) -> BlockPhysics.clear());
		CommandRegistrationCallback.EVENT.register((dispatcher, context, environment) -> CrumpleCommand.register(dispatcher));

		ServerPlayNetworking.registerGlobalReceiver(Payloads.Drive.TYPE, (p, c) -> {
			if (c.player().getVehicle() instanceof CarEntity car && car.driver() == c.player()) {
				car.drive(p);
			}
		});
		ServerPlayNetworking.registerGlobalReceiver(Payloads.Action.TYPE, (p, c) -> {
			if (c.player().getVehicle() instanceof CarEntity car) {
				car.action(c.player(), p.kind());
			}
		});
	}

	private static void fillTab(CreativeModeTab.Output out) {
		CARS.values().forEach(out::accept);
		out.accept(WRENCH);
		out.accept(WINCH);
		RoadBlocks.ITEMS.forEach(out::accept);
	}
}
