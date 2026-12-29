package dev.ashlar.hud;

import java.util.ArrayList;
import java.util.List;

import dev.ashlar.anim.Motion;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices.EquipmentDisplay;
import dev.ashlar.config.Choices.HudLayout;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.UiFont;
import dev.ashlar.skin.ItemOverlays;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** Condition of armour and tools: only what is about to break, or everything that can. */
final class EquipmentView {
	private static final EquipmentSlot[] SLOTS = {EquipmentSlot.MAINHAND, EquipmentSlot.OFFHAND, EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
	private static final int TILE = 20;
	private static final int TILE_WITH_NUMBER = 28;
	private static final int GAP = 1;
	private static final float WORN = 0.25F;
	private static final float CRITICAL = 0.1F;

	private record Entry(ItemStack stack, float durability, String left) {
	}

	private final List<Entry> entries = new ArrayList<>(SLOTS.length);

	void tick(Player player) {
		this.entries.clear();

		if (AshlarConfig.EQUIPMENT.is(EquipmentDisplay.OFF)) {
			return;
		}

		boolean always = AshlarConfig.EQUIPMENT.is(EquipmentDisplay.ALWAYS);

		for (EquipmentSlot slot : SLOTS) {
			ItemStack stack = player.getItemBySlot(slot);
			// Held items already show their bar in the hotbar, so they only appear as a warning.
			boolean held = slot == EquipmentSlot.MAINHAND || slot == EquipmentSlot.OFFHAND;

			if (stack.isDamageableItem() && (always && !held || ItemOverlays.durability(stack) <= (held ? CRITICAL : WORN))) {
				this.add(stack);
			}
		}
	}

	private void add(ItemStack stack) {
		this.entries.add(new Entry(stack, ItemOverlays.durability(stack), Integer.toString(stack.getMaxDamage() - stack.getDamageValue())));
	}

	void fillSample() {
		this.entries.clear();
		int[] damage = {20, 420, 90, 400};
		ItemStack[] stacks = {new ItemStack(Items.DIAMOND_HELMET), new ItemStack(Items.DIAMOND_CHESTPLATE), new ItemStack(Items.DIAMOND_LEGGINGS), new ItemStack(Items.DIAMOND_BOOTS)};

		for (int i = 0; i < stacks.length; i++) {
			stacks[i].setDamageValue(damage[i]);
			this.add(stacks[i]);
		}
	}

	boolean isEmpty() {
		return this.entries.isEmpty();
	}

	private static boolean numbers() {
		return AshlarConfig.HUD_LAYOUT.is(HudLayout.EXPANDED) || AshlarConfig.HUD_NUMBERS.on();
	}

	int width() {
		return this.entries.size() * (TILE + GAP) - GAP;
	}

	int height() {
		return numbers() ? TILE_WITH_NUMBER : TILE;
	}

	void draw(Canvas canvas) {
		Palette palette = Palette.get();
		int height = this.height();

		for (int i = 0; i < this.entries.size(); i++) {
			Entry entry = this.entries.get(i);
			boolean critical = entry.durability <= CRITICAL;
			int x = i * (TILE + GAP);
			int face = critical ? Colors.mix(palette.hudFace, Colors.withAlpha(0xFF8E2A20, 0.85F), Motion.pulse(1000.0F)) : palette.hudFace;
			canvas.face(x, 0.0F, TILE, height, Radius.CONTROL, face, palette.hudEdge, 0x30000000);
		}

		canvas.flush();

		for (int i = 0; i < this.entries.size(); i++) {
			Entry entry = this.entries.get(i);
			int x = i * (TILE + GAP);
			canvas.graphics().renderFakeItem(entry.stack, x + 2, 1);
			ItemOverlays.drawDurabilityBar(canvas, entry.durability, x + 2, 3);

			if (numbers()) {
				canvas.text(entry.left, UiFont.Role.SMALL, x + (TILE - canvas.width(entry.left, UiFont.Role.SMALL) + 1) / 2, 20, palette.hudText, false);
			}
		}
	}
}
