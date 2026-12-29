package dev.criticality.registry;

import dev.criticality.Criticality;
import dev.criticality.profile.DetonationProfile;
import net.fabricmc.fabric.api.event.registry.DynamicRegistries;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.TicketType;
import net.minecraft.world.damagesource.DamageType;

public final class ModRegistries {
	/** Data-driven devices, see {@code data/criticality/criticality/device}. */
	public static final ResourceKey<Registry<DetonationProfile>> DEVICE = ResourceKey.createRegistryKey(Criticality.id("device"));

	public static final ResourceKey<DetonationProfile> LITTLE_BOY = device("little_boy");
	public static final ResourceKey<DetonationProfile> FAT_MAN = device("fat_man");
	public static final ResourceKey<DetonationProfile> TSAR_BOMBA = device("tsar_bomba");
	public static final ResourceKey<DetonationProfile> TRINITY = device("trinity");
	public static final ResourceKey<DetonationProfile> CASTLE_BRAVO = device("castle_bravo");
	public static final ResourceKey<DetonationProfile> DAVY_CROCKETT = device("davy_crockett");

	public static final ResourceKey<DamageType> BLAST_DAMAGE = ResourceKey.create(Registries.DAMAGE_TYPE, Criticality.id("nuclear_blast"));
	public static final ResourceKey<DamageType> FLASH_DAMAGE = ResourceKey.create(Registries.DAMAGE_TYPE, Criticality.id("nuclear_flash"));

	/** Loads chunks for the blast without ticking them; expires on its own after five seconds. */
	public static final TicketType BLAST_TICKET = Registry.register(BuiltInRegistries.TICKET_TYPE, Criticality.id("blast"),
			new TicketType(100L, TicketType.FLAG_LOADING));

	/** Keeps the surroundings of a live device ticking, so that it also goes off with nobody nearby. Renewed by the device. */
	public static final TicketType DEVICE_TICKET = Registry.register(BuiltInRegistries.TICKET_TYPE, Criticality.id("device"),
			new TicketType(60L, TicketType.FLAG_PERSIST | TicketType.FLAG_LOADING | TicketType.FLAG_SIMULATION | TicketType.FLAG_KEEP_DIMENSION_ACTIVE));

	private ModRegistries() {
	}

	private static ResourceKey<DetonationProfile> device(String name) {
		return ResourceKey.create(DEVICE, Criticality.id(name));
	}

	public static void init() {
		DynamicRegistries.registerSynced(DEVICE, DetonationProfile.CODEC);
	}
}
