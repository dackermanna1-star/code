package net.alicemod.brain;

import java.time.LocalDate;
import java.util.Locale;
import net.alicemod.dialogue.Facts;
import net.alicemod.entity.AliceEntity;
import net.alicemod.memory.Bond;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.util.Names;
import net.alicemod.world.GiftTaste;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.core.component.DataComponents;
import org.jspecify.annotations.Nullable;

/** Describes the current situation for the dialogue scripts. All names used there are defined here. */
final class FactsBuilder {
	private FactsBuilder() {
	}

	static Facts build(AliceBrain brain, ServerPlayer player, PlayerMemory memory) {
		AliceEntity body = brain.body();
		Surroundings around = brain.surroundings();
		Facts facts = new Facts();
		long day = WorldClock.day(body.level());

		facts.put("time", around.phase()).flag("night", around.night()).flag("day", !around.night()).put("day_number", day);
		facts.put("weather", around.thundering() ? "thunder" : around.raining() ? "rain" : around.snowing() ? "snow" : "clear");
		facts.flag("raining", around.raining()).flag("thunder", around.thundering()).flag("snowing", around.snowing());
		facts.put("biome", around.biome()).put("land", around.land()).put("dim", around.dimension());
		facts.flag("cold", around.cold()).flag("hot", around.hot());
		facts.flag("underground", around.underground()).flag("deep", around.deep()).flag("indoors", around.indoors()).flag("high", around.high()).flag("outside", around.openSky());
		facts.flag("dark", around.light() < 7).flag("water", around.waterNear()).flag("lava", around.lavaNear()).flag("campfire", around.campfireNear());
		facts.put("structure", around.structure());
		facts.flag("danger", around.danger()).put("hostiles", around.hostiles().size());
		if (around.danger()) {
			facts.put("hostile", Names.of(around.hostiles().getFirst().getType()));
		}
		if (!around.animals().isEmpty()) {
			facts.put("animal", Names.of(around.animals().getFirst().getType()));
		}

		String name = memory.fact("name");
		facts.put("player", name == null ? player.getPlainTextName() : capitalise(name)).flag("knows_name", name != null);
		float health = player.getHealth() / player.getMaxHealth();
		facts.put("hp", Math.round(health * 100.0f)).flag("hurt", health < 0.5f).flag("hungry", player.getFoodData().getFoodLevel() <= 8);
		facts.flag("armored", player.getArmorValue() >= 8).flag("sneaking", player.isShiftKeyDown()).flag("swimming", player.isInWater()).flag("riding", player.isPassenger());
		ItemStack held = player.getMainHandItem();
		if (!held.isEmpty()) {
			facts.put("holding", Names.of(held)).put("holding_kind", kindOf(held)).flag("can_gift", GiftTaste.isGift(held));
		}
		PlayerActivity activity = brain.activityOf(player);
		Activity current = activity.current();
		facts.put("doing", current == null ? "nothing" : current.id());
		for (Activity kind : Activity.values()) {
			facts.flag("did_" + kind.id(), activity.strength(kind) > 2.0);
			facts.put("total_" + kind.id(), activity.total(kind));
		}
		facts.put("last_crafted", activity.lastCrafted()).put("last_killed", activity.lastKilled());

		facts.put("bond", memory.level().ordinal()).put("trust", Math.round(memory.bond().get(Bond.Axis.TRUST))).put("affection", Math.round(memory.bond().get(Bond.Axis.AFFECTION)));
		facts.put("days", memory.daysTogether()).put("minutes", memory.minutesTogether()).put("conversations", memory.conversations()).put("deaths", memory.deaths());
		facts.put("gifts", memory.totalGifts()).put("memories", memory.memories().size()).put("statements", memory.statements().size()).put("places", memory.placesVisited());
		facts.flag("introduced", memory.introduced()).flag("ignored", memory.ignored() > 1).put("hurt_her", memory.timesHurtHer());
		facts.flag("sore", memory.lastHurtHerTime() != Long.MIN_VALUE && brain.time() - memory.lastHurtHerTime() < 6000);
		facts.put("since_talk", brain.minutesSinceTalk(player)).flag("first_today", brain.isFirstTalkToday(player));

		facts.put("emotion", brain.emotions().shown().id()).put("mood", brain.emotions().mood()).flag("resting", body.getPosture().isSeated());
		facts.flag("wounded", body.getHealth() < body.getMaxHealth() * 0.6f).put("mode", brain.data().mode().name().toLowerCase(Locale.ROOT));
		facts.flag("companion", player.getUUID().equals(brain.data().companion()));
		if (!body.getMainHandItem().isEmpty()) {
			facts.put("carrying", Names.of(body.getMainHandItem()));
		}
		place(facts, "home", brain.homeOf(player), player);
		place(facts, "death", memory.deathPlace(), player);

		LocalDate today = LocalDate.now();
		facts.flag("christmas", today.getMonthValue() == 12 && today.getDayOfMonth() >= 20 && today.getDayOfMonth() <= 27);
		facts.flag("new_year", today.getMonthValue() == 1 && today.getDayOfMonth() <= 3).flag("halloween", today.getMonthValue() == 10 && today.getDayOfMonth() >= 28);

		return facts.fallback(key -> lookup(memory, key));
	}

	private static @Nullable String lookup(PlayerMemory memory, String key) {
		if (key.startsWith("fact.")) {
			return memory.fact(key.substring(5));
		}
		if (key.startsWith("said.")) {
			PlayerMemory.TopicRecord record = memory.topic(key.substring(5));
			return record == null ? null : Integer.toString(record.count());
		}
		if (key.startsWith("has.")) {
			MemoryKind kind = MemoryKind.byName(key.substring(4));
			return kind != null && memory.has(kind) ? "true" : null;
		}
		if (key.startsWith("visited.")) {
			return memory.hasVisited(key.substring(8).replace('_', ' ')) ? "true" : null;
		}
		return null;
	}

	/** home / home_dir / home_dist, only while in the same dimension. */
	private static void place(Facts facts, String name, @Nullable GlobalPos pos, ServerPlayer player) {
		if (pos == null) {
			return;
		}
		facts.flag("knows_" + name, true);
		if (pos.dimension() != player.level().dimension()) {
			return;
		}
		double dx = pos.pos().getX() + 0.5 - player.getX();
		double dz = pos.pos().getZ() + 0.5 - player.getZ();
		int distance = (int) Math.round(Math.sqrt(dx * dx + dz * dz));
		facts.flag(name, true).put(name + "_dir", Names.direction(dx, dz)).put(name + "_dist", distance < 40 ? distance : Math.round(distance / 10.0) * 10).flag("at_" + name, distance < 14);
	}

	static String kindOf(ItemStack stack) {
		if (stack.is(ItemTags.SWORDS) || stack.is(ItemTags.AXES)) {
			return "weapon";
		}
		if (stack.is(ItemTags.PICKAXES) || stack.is(ItemTags.SHOVELS) || stack.is(ItemTags.HOES)) {
			return "tool";
		}
		if (stack.has(DataComponents.FOOD)) {
			return "food";
		}
		if (stack.is(ItemTags.FLOWERS)) {
			return "flower";
		}
		if (stack.has(DataComponents.EQUIPPABLE) && stack.get(DataComponents.EQUIPPABLE).slot().getType() == EquipmentSlot.Type.HUMANOID_ARMOR) {
			return "armor";
		}
		return stack.getItem() instanceof BlockItem ? "block" : "other";
	}

	private static String capitalise(String name) {
		StringBuilder out = new StringBuilder();
		for (String word : name.split(" ")) {
			if (!word.isEmpty()) {
				out.append(out.isEmpty() ? "" : " ").append(Character.toUpperCase(word.charAt(0))).append(word.substring(1));
			}
		}
		return out.toString();
	}
}
