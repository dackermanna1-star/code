package dev.upheaval;

import dev.upheaval.config.UpheavalConfig;
import dev.upheaval.net.UpheavalNetworking;
import dev.upheaval.registry.UpheavalBlocks;
import dev.upheaval.registry.UpheavalSounds;
import dev.upheaval.server.DestructionManager;
import dev.upheaval.server.UpheavalCommand;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class Upheaval implements ModInitializer {
    public static final String MOD_ID = "upheaval";
    public static final Logger LOGGER = LoggerFactory.getLogger("Upheaval");

    public static Identifier id(String path) {
        return Identifier.fromNamespaceAndPath(MOD_ID, path);
    }

    @Override
    public void onInitialize() {
        UpheavalConfig.load();
        UpheavalSounds.register();
        UpheavalBlocks.register();
        UpheavalNetworking.register();
        DestructionManager.registerEvents();
        CommandRegistrationCallback.EVENT.register((dispatcher, access, environment) -> UpheavalCommand.register(dispatcher));
    }
}
