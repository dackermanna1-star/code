package dev.arcadecraft.client.render;

import dev.arcadecraft.ArcadeCraft;
import java.util.LinkedHashMap;
import java.util.Map;
import net.fabricmc.fabric.api.client.model.loading.v1.ExtraModelKey;
import net.fabricmc.fabric.api.client.model.loading.v1.ModelLoadingPlugin;
import net.fabricmc.fabric.api.client.model.loading.v1.SimpleUnbakedExtraModel;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.block.model.BlockStateModel;
import org.jspecify.annotations.Nullable;

/** Moving machine parts. They are ordinary JSON models, baked with the resource pack and posed by the renderers. */
public final class MachineModels {
	private static final Map<String, ExtraModelKey<BlockStateModel>> KEYS = new LinkedHashMap<>();

	public static final ExtraModelKey<BlockStateModel> JOYSTICK = part("arcade_parts_joystick");
	public static final ExtraModelKey<BlockStateModel> BUTTON_RED = part("arcade_parts_button_red");
	public static final ExtraModelKey<BlockStateModel> BUTTON_YELLOW = part("arcade_parts_button_yellow");
	public static final ExtraModelKey<BlockStateModel> BUTTON_GREEN = part("arcade_parts_button_green");
	public static final ExtraModelKey<BlockStateModel> BUTTON_BLUE = part("arcade_parts_button_blue");
	public static final ExtraModelKey<BlockStateModel> TICKET = part("arcade_parts_ticket");

	public static final ExtraModelKey<BlockStateModel> CLAW_CROSSBAR = part("claw_machine_crossbar");
	public static final ExtraModelKey<BlockStateModel> CLAW_CARRIAGE = part("claw_machine_carriage");
	public static final ExtraModelKey<BlockStateModel> CLAW_CABLE = part("claw_machine_cable");
	public static final ExtraModelKey<BlockStateModel> CLAW_HUB = part("claw_machine_hub");
	public static final ExtraModelKey<BlockStateModel> CLAW_FINGER = part("claw_machine_finger");

	public static final ExtraModelKey<BlockStateModel> MOLE = part("whack_a_mole_mole");
	public static final ExtraModelKey<BlockStateModel> MOLE_DAZED = part("whack_a_mole_mole_dazed");
	public static final ExtraModelKey<BlockStateModel> MOLE_GOLD = part("whack_a_mole_mole_gold");
	public static final ExtraModelKey<BlockStateModel> MOLE_GOLD_DAZED = part("whack_a_mole_mole_gold_dazed");
	public static final ExtraModelKey<BlockStateModel> HELMET = part("whack_a_mole_helmet");
	public static final ExtraModelKey<BlockStateModel> CREEPER = part("whack_a_mole_creeper");
	public static final ExtraModelKey<BlockStateModel> MALLET = part("whack_a_mole_mallet");

	public static final ExtraModelKey<BlockStateModel> BACKBOARD = part("basketball_arcade_backboard");

	private MachineModels() {
	}

	private static ExtraModelKey<BlockStateModel> part(String name) {
		ExtraModelKey<BlockStateModel> key = ExtraModelKey.create(() -> "arcadecraft:" + name);
		KEYS.put(name, key);
		return key;
	}

	public static void register() {
		ModelLoadingPlugin.register(context -> KEYS.forEach((name, key) ->
				context.addModel(key, SimpleUnbakedExtraModel.blockStateModel(ArcadeCraft.id("block/" + name)))));
	}

	static @Nullable BlockStateModel get(ExtraModelKey<BlockStateModel> key) {
		return Minecraft.getInstance().getModelManager().getModel(key);
	}
}
