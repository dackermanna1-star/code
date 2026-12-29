package dev.ashlar.hud;

import dev.ashlar.config.AshlarConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.core.component.DataComponents;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/**
 * What the HUD shows, separated from how it is drawn. The live HUD fills it from the player once
 * per frame; the HUD editor fills it with {@linkplain #fillSample() sample values}.
 */
public final class HudState {
	/** What the player's hearts look like in vanilla. */
	public enum HealthTone {
		NORMAL, POISONED, WITHERED, FROZEN
	}

	public float health;
	public float maxHealth;
	public float absorption;
	public HealthTone healthTone = HealthTone.NORMAL;
	public boolean hardcore;
	public boolean regenerating;
	public int armor;

	public int food;
	public float saturation;
	public boolean hungerEffect;
	/** Hunger points the held food would restore. */
	public int foodPreview;

	public int air;
	public int maxAir;
	public boolean submerged;

	public float mountHealth;
	public float maxMountHealth;

	public boolean offhandLeft;
	public boolean survival;

	void fill(Minecraft minecraft, Player player) {
		this.health = player.getHealth();
		this.maxHealth = Math.max((float) player.getAttributeValue(Attributes.MAX_HEALTH), 1.0F);
		this.absorption = player.getAbsorptionAmount();
		this.healthTone = player.hasEffect(MobEffects.POISON) ? HealthTone.POISONED
				: player.hasEffect(MobEffects.WITHER) ? HealthTone.WITHERED
				: player.isFullyFrozen() ? HealthTone.FROZEN
				: HealthTone.NORMAL;
		this.hardcore = player.level().getLevelData().isHardcore();
		this.regenerating = player.hasEffect(MobEffects.REGENERATION);
		this.armor = player.getArmorValue();

		this.food = player.getFoodData().getFoodLevel();
		this.saturation = player.getFoodData().getSaturationLevel();
		this.hungerEffect = player.hasEffect(MobEffects.HUNGER);
		this.foodPreview = AshlarConfig.FOOD_PREVIEW.on() ? previewFood(player) : 0;

		this.maxAir = player.getMaxAirSupply();
		this.air = Mth.clamp(player.getAirSupply(), 0, this.maxAir);
		this.submerged = player.isEyeInFluid(FluidTags.WATER);

		if (player.getVehicle() instanceof LivingEntity mount && mount.showVehicleHealth()) {
			this.mountHealth = mount.getHealth();
			this.maxMountHealth = mount.getMaxHealth();
		} else {
			this.mountHealth = 0.0F;
			this.maxMountHealth = 0.0F;
		}

		this.offhandLeft = player.getMainArm() == HumanoidArm.RIGHT;
		this.survival = minecraft.gameMode != null && minecraft.gameMode.canHurtPlayer();
	}

	private static int previewFood(Player player) {
		int main = nutrition(player, player.getMainHandItem());
		return main > 0 ? main : nutrition(player, player.getOffhandItem());
	}

	private static int nutrition(Player player, ItemStack stack) {
		FoodProperties food = stack.get(DataComponents.FOOD);
		return food != null && player.canEat(food.canAlwaysEat()) ? food.nutrition() : 0;
	}

	/** Values that show every feature of the HUD, for the editor. */
	public void fillSample() {
		this.health = 15.0F;
		this.maxHealth = 20.0F;
		this.absorption = 4.0F;
		this.healthTone = HealthTone.NORMAL;
		this.armor = 14;
		this.food = 13;
		this.saturation = 5.0F;
		this.foodPreview = 5;
		this.maxAir = 300;
		this.air = 210;
		this.submerged = true;
		this.maxMountHealth = 0.0F;
		this.offhandLeft = true;
		this.survival = true;
	}

	static ItemStack[] sampleHotbar() {
		return new ItemStack[] {
				new ItemStack(Items.DIAMOND_SWORD), new ItemStack(Items.DIAMOND_PICKAXE), new ItemStack(Items.IRON_AXE), new ItemStack(Items.BOW),
				new ItemStack(Items.OAK_PLANKS, 64), new ItemStack(Items.TORCH, 32), new ItemStack(Items.BREAD, 12), ItemStack.EMPTY, new ItemStack(Items.WATER_BUCKET)
		};
	}
}
