package net.alicemod.brain;

import java.util.Map;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.entity.AliceEntity;
import net.alicemod.memory.Bond;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.util.Names;
import net.alicemod.world.GiftTaste;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.particles.ItemParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.boss.wither.WitherBoss;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.warden.Warden;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Turns changes in the world and things players do into reactions, memories and trust. Mostly
 * called by game events; only the comparison of surroundings runs regularly.
 */
public final class Noticing {
	private static final double WITNESS_RANGE = 24.0;

	private final AliceBrain brain;
	private Surroundings before = Surroundings.UNKNOWN;
	private boolean started;
	private String land = "";
	private int landSince;
	private boolean landHandled = true;
	private int dangerSince = -1;
	private int killsInFight;
	private int blocksPlaced;
	private int lastPlaced;
	private int kitchenUntil;

	Noticing(AliceBrain brain) {
		this.brain = brain;
	}

	private int now() {
		return this.brain.body().tickCount;
	}

	private boolean witnesses(ServerPlayer player) {
		return player.level() == this.brain.level() && player.distanceToSqr(this.brain.body()) < WITNESS_RANGE * WITNESS_RANGE;
	}

	private void react(String id) {
		this.brain.reactions().react(id);
	}

	// --- surroundings -----------------------------------------------------------------------

	void compare(Surroundings around, @Nullable ServerPlayer companion) {
		Surroundings old = this.before;
		this.before = around;
		if (!this.started) {
			this.started = true;
			this.land = around.land();
			return;
		}
		if (around.dimension().equals(old.dimension())) {
			this.compareSky(old, around);
			this.comparePlace(old, around, companion);
		}
		this.compareDanger(old, around, companion);
	}

	private void compareSky(Surroundings old, Surroundings around) {
		if (around.underground() || !around.dimension().equals("overworld")) {
			return;
		}
		if (around.thundering() && !old.thundering()) {
			this.react("thunder");
		} else if (around.raining() && !old.raining()) {
			this.react("rain");
		} else if (around.snowing() && !old.snowing()) {
			this.react("snow");
		} else if (old.raining() && !around.raining() && !around.snowing() && around.land().equals(old.land())) {
			this.react("rain_over");
		}
		if (!around.phase().equals(old.phase())) {
			switch (around.phase()) {
				case "dawn" -> this.react("sunrise");
				case "evening" -> this.react("sunset");
				case "night" -> this.react("night");
				case "midnight" -> this.react("midnight");
				default -> {
				}
			}
		}
	}

	private void comparePlace(Surroundings old, Surroundings around, @Nullable ServerPlayer companion) {
		if (around.underground() && !old.underground()) {
			this.react("enter_cave");
		} else if (old.underground() && !around.underground()) {
			this.react("leave_cave");
		}
		if (around.deep() && !old.deep() && around.underground()) {
			this.react("deep");
		}
		if (around.high() && !old.high()) {
			this.react("view");
		}
		if (!around.land().equals(this.land)) {
			this.land = around.land();
			this.landSince = this.now();
			this.landHandled = false;
		}
		// Only once they have really arrived, not while crossing a corner of it.
		if (!this.landHandled && this.now() - this.landSince > 140 && companion != null && this.witnesses(companion)) {
			this.landHandled = true;
			PlayerMemory memory = this.brain.memoryOf(companion);
			if (memory.visit(around.land())) {
				this.brain.remember(companion, MemoryKind.PLACE, around.biome());
				memory.gain(Bond.Source.DISCOVERY, Bond.Axis.AFFECTION, 0.9f, WorldClock.day(this.brain.level()));
				memory.gain(Bond.Source.DISCOVERY, Bond.Axis.FAMILIARITY, 0.9f, WorldClock.day(this.brain.level()));
				this.react("new_place");
			} else {
				this.react("familiar_place");
			}
		}
		if (!around.structure().isEmpty() && !around.structure().equals(old.structure()) && companion != null && this.witnesses(companion)) {
			PlayerMemory memory = this.brain.memoryOf(companion);
			if (memory.visit(around.structure())) {
				this.brain.remember(companion, MemoryKind.STRUCTURE, around.structure());
				memory.gain(Bond.Source.DISCOVERY, Bond.Axis.AFFECTION, 1.4f, WorldClock.day(this.brain.level()));
				memory.gain(Bond.Source.DISCOVERY, Bond.Axis.TRUST, 0.6f, WorldClock.day(this.brain.level()));
			}
			this.brain.reactions().react("structure", Map.of("structure", around.structure()));
		}
	}

	private void compareDanger(Surroundings old, Surroundings around, @Nullable ServerPlayer companion) {
		if (around.danger()) {
			LivingEntity threat = this.brain.mainThreat();
			if (this.dangerSince < 0) {
				this.dangerSince = this.now();
				this.killsInFight = 0;
			}
			if (threat instanceof Creeper && companion != null) {
				boolean behind = isBehind(companion, threat);
				if (threat.distanceToSqr(companion) < 64.0) {
					this.brain.reactions().react(behind ? "creeper_behind" : "creeper", Map.of("hostile", "creeper"), threat);
				}
			} else if (threat != null && !old.danger()) {
				boolean behind = companion != null && isBehind(companion, threat) && threat.distanceToSqr(companion) < 100.0;
				this.brain.reactions().react(behind ? "hostile_behind" : "hostile", Map.of("hostile", Names.of(threat.getType())), threat);
			}
		} else if (old.danger()) {
			int lasted = this.now() - this.dangerSince;
			this.dangerSince = -1;
			if (this.killsInFight >= 3 && companion != null) {
				this.brain.remember(companion, MemoryKind.BATTLE, this.brain.activityOf(companion).lastKilled());
				this.brain.reactions().react("battle_won", Map.of("kills", Integer.toString(this.killsInFight)), companion);
			} else if (lasted > 100) {
				this.react("danger_over");
			}
			this.killsInFight = 0;
		}
	}

	private static boolean isBehind(ServerPlayer player, LivingEntity other) {
		Vec3 towards = other.position().subtract(player.position()).normalize();
		return player.getLookAngle().dot(towards) < -0.15;
	}

	// --- the companion's condition ----------------------------------------------------------

	void checkCompanion(ServerPlayer companion) {
		if (!this.witnesses(companion) || companion.isCreative()) {
			return;
		}
		float health = companion.getHealth() / companion.getMaxHealth();
		if (health < 0.35f) {
			this.brain.reactions().react("player_low", Map.of(), companion);
		}
		if (companion.getFoodData().getFoodLevel() <= 6) {
			this.shareFood(companion);
		}
		ItemStack held = companion.getMainHandItem();
		if (held.isDamageableItem() && held.getMaxDamage() > 40 && held.getMaxDamage() - held.getDamageValue() < held.getMaxDamage() * 0.06f) {
			this.brain.reactions().react("tool_breaking", Map.of("item", Names.of(held)), companion);
		}
		int still = this.brain.activityOf(companion).stillFor();
		if (still == 90) {
			this.react("player_idle");
		}
	}

	/** Once a day she has something to spare for a hungry friend. */
	private void shareFood(ServerPlayer companion) {
		long day = WorldClock.day(this.brain.level());
		if (this.brain.data().lastGiftDay() == day || companion.distanceToSqr(this.brain.body()) > 36.0 || this.brain.surroundings().danger() || !this.brain.memoryOf(companion).introduced()) {
			this.brain.reactions().react("player_hungry", Map.of(), companion);
			return;
		}
		this.brain.data().setLastGiftDay(day);
		Item[] choices = {Items.BREAD, Items.BAKED_POTATO, Items.APPLE, Items.COOKIE};
		Item food = choices[this.brain.body().getRandom().nextInt(choices.length)];
		this.give(companion, new ItemStack(food, food == Items.COOKIE ? 6 : 3));
		this.brain.reactions().react("share_food", Map.of("item", Names.of(food)), companion);
	}

	/** Hands an item over: a gentle toss that ends at the player's feet. */
	public void give(ServerPlayer player, ItemStack stack) {
		AliceEntity body = this.brain.body();
		body.playGesture(Gesture.GIVE);
		Vec3 from = body.position().add(0.0, 1.1, 0.0);
		ItemEntity item = new ItemEntity(this.brain.level(), from.x, from.y, from.z, stack);
		Vec3 push = player.position().subtract(body.position()).multiply(1.0, 0.0, 1.0).scale(0.09);
		item.setDeltaMovement(push.x, 0.18, push.z);
		item.setPickUpDelay(12);
		this.brain.level().addFreshEntity(item);
	}

	// --- gifts ------------------------------------------------------------------------------

	public void receiveGift(ServerPlayer player, ItemStack gift) {
		PlayerMemory memory = this.brain.memoryOf(player);
		GiftTaste taste = GiftTaste.of(gift);
		String name = Names.of(gift);
		int before = memory.countGift(name);
		long day = WorldClock.day(this.brain.level());
		memory.gain(Bond.Source.GIFT, Bond.Axis.AFFECTION, taste.affection / (1.0f + before * 0.6f), day);
		if (taste == GiftTaste.LOVED || taste == GiftTaste.LIKED && before == 0) {
			this.brain.remember(player, MemoryKind.GIFT, name);
		}
		AliceEntity body = this.brain.body();
		body.standUp();
		Emotion emotion = switch (taste) {
			case LOVED -> Emotion.EXCITED;
			case LIKED -> Emotion.HAPPY;
			case NEUTRAL -> Emotion.CURIOUS;
			case DISLIKED -> Emotion.CONFUSED;
		};
		this.brain.emotions().feel(emotion, 1.0f, 90, 2);
		this.brain.emotions().nudge(taste.affection * 0.05f, 0.05f);
		body.playGesture(Gesture.RECEIVE);
		if (gift.has(DataComponents.FOOD) && taste != GiftTaste.DISLIKED) {
			this.brain.level().sendParticles(new ItemParticleOption(ParticleTypes.ITEM, gift), body.getX(), body.getEyeY() - 0.15, body.getZ(), 8, 0.12, 0.05, 0.12, 0.03);
			body.heal(4.0f);
		} else {
			body.holdFor(gift, 1400);
		}
		String topic = before >= 3 ? "gift.repeat" : "gift." + taste.name().toLowerCase(java.util.Locale.ROOT);
		Map<String, String> facts = Map.of("item", name, "gift_kind", FactsBuilder.kindOf(gift), "given_before", Integer.toString(before));
		if (this.brain.conversation() == null) {
			this.brain.remark(player, topic, facts, true);
		} else {
			this.brain.reactions().suppress("gift", 200);
			this.brain.conversation().bringUp(topic, facts);
		}
	}

	// --- what players do --------------------------------------------------------------------

	public void onBlockMined(ServerPlayer player, Block block) {
		PlayerActivity activity = this.brain.activityOf(player);
		var state = block.defaultBlockState();
		String name = Names.of(block);
		if (state.is(BlockTags.LOGS)) {
			activity.record(Activity.WOODCUTTING, 1.2);
			if (activity.total(Activity.WOODCUTTING) % 24 == 12) {
				this.witness(player, "woodcutting", Map.of("item", name));
			}
			return;
		}
		if (block instanceof CropBlock || state.is(Blocks.PUMPKIN) || state.is(Blocks.MELON) || state.is(Blocks.SUGAR_CANE)) {
			activity.record(Activity.FARMING, 1.0);
			this.witness(player, "harvest", Map.of("item", name));
			return;
		}
		boolean precious = state.is(BlockTags.DIAMOND_ORES) || state.is(BlockTags.EMERALD_ORES) || state.is(Blocks.ANCIENT_DEBRIS);
		if (precious) {
			String find = state.is(BlockTags.DIAMOND_ORES) ? "diamonds" : state.is(BlockTags.EMERALD_ORES) ? "emeralds" : "ancient debris";
			activity.record(Activity.MINING, 2.0);
			if (this.witnesses(player)) {
				this.brain.remember(player, MemoryKind.RARE_FIND, find);
				this.brain.reactions().react("rare_find", Map.of("find", find), player);
				this.brain.memoryOf(player).gain(Bond.Source.DISCOVERY, Bond.Axis.AFFECTION, 0.8f, WorldClock.day(this.brain.level()));
			}
			return;
		}
		boolean ore = state.is(BlockTags.IRON_ORES) || state.is(BlockTags.GOLD_ORES) || state.is(BlockTags.COPPER_ORES) || state.is(BlockTags.LAPIS_ORES) || state.is(BlockTags.REDSTONE_ORES) || state.is(BlockTags.COAL_ORES);
		if (ore) {
			activity.record(Activity.MINING, 1.6);
			this.witness(player, "ore", Map.of("find", name.replace("deepslate ", "").replace(" ore", "")));
			return;
		}
		if (state.is(BlockTags.MINEABLE_WITH_PICKAXE)) {
			activity.record(Activity.MINING, 0.7);
			if (activity.total(Activity.MINING) % 90 == 45) {
				this.witness(player, "mining", Map.of());
			}
		}
	}

	public void onItemUsed(ServerPlayer player, Item item) {
		if (item instanceof BlockItem blockItem) {
			Block block = blockItem.getBlock();
			if (block instanceof CropBlock) {
				this.brain.activityOf(player).record(Activity.FARMING, 0.8);
				this.witness(player, "planting", Map.of("item", Names.of(item)));
				return;
			}
			this.brain.activityOf(player).record(Activity.BUILDING, 0.8);
			if (!this.witnesses(player)) {
				return;
			}
			this.blocksPlaced = this.now() - this.lastPlaced > 1800 ? 1 : this.blocksPlaced + 1;
			this.lastPlaced = this.now();
			if (block.defaultBlockState().is(BlockTags.BEDS)) {
				this.witness(player, "placed_bed", Map.of());
			} else if (this.blocksPlaced == 30) {
				this.brain.reactions().react("building", Map.of("item", Names.of(item)), player);
			} else if (this.blocksPlaced == 140) {
				this.brain.remember(player, MemoryKind.BUILD, Names.of(item) + " building");
				this.brain.reactions().react("building_big", Map.of("item", Names.of(item)), player);
			}
			return;
		}
		if (item == Items.ROTTEN_FLESH || item == Items.SPIDER_EYE || item == Items.POISONOUS_POTATO || item == Items.PUFFERFISH) {
			this.witness(player, "ate_gross", Map.of("item", Names.of(item)));
		} else if (item == Items.GOLDEN_APPLE || item == Items.ENCHANTED_GOLDEN_APPLE) {
			this.witness(player, "golden_apple", Map.of());
		} else if (item.components().has(DataComponents.FOOD) && this.now() > this.kitchenUntil) {
			this.kitchenUntil = this.now() + 6000;
			this.witness(player, "eating", Map.of("item", Names.of(item)));
		}
	}

	public void onCrafted(ServerPlayer player, Item item) {
		PlayerActivity activity = this.brain.activityOf(player);
		activity.record(Activity.CRAFTING, 2.0);
		String name = Names.of(item);
		activity.setLastCrafted(name);
		if (name.startsWith("diamond ") || name.startsWith("netherite ") || item == Items.ENCHANTING_TABLE || item == Items.BEACON || item == Items.JUKEBOX || item == Items.ENDER_EYE || item == Items.SHIELD) {
			this.witness(player, "crafted_great", Map.of("item", name));
		} else if (item == Items.CAKE || item == Items.COOKIE || item == Items.PUMPKIN_PIE) {
			this.witness(player, "baked", Map.of("item", name));
		} else if (name.endsWith(" bed")) {
			this.witness(player, "crafted_bed", Map.of("item", name));
		} else if (name.contains("pickaxe") || name.contains("sword") || name.contains("axe") || name.contains("chestplate") || name.contains("helmet") || name.contains("leggings") || name.contains("boots")) {
			this.witness(player, "crafted_gear", Map.of("item", name));
		}
	}

	public void onKilled(ServerPlayer player, EntityType<?> type, LivingEntity victim) {
		String name = Names.of(type);
		PlayerActivity activity = this.brain.activityOf(player);
		activity.setLastKilled(name);
		if (victim instanceof Enemy) {
			activity.record(Activity.FIGHTING, 2.5);
			if (!this.witnesses(player)) {
				return;
			}
			long day = WorldClock.day(this.brain.level());
			PlayerMemory memory = this.brain.memoryOf(player);
			this.killsInFight++;
			memory.gain(Bond.Source.COMBAT, Bond.Axis.TRUST, 0.5f, day);
			if (victim instanceof EnderDragon || victim instanceof WitherBoss || victim instanceof Warden) {
				this.brain.remember(player, MemoryKind.BOSS, name);
				memory.gain(Bond.Source.COMBAT, Bond.Axis.TRUST, 4.0f, day);
				this.brain.reactions().react("boss_down", Map.of("hostile", name), player);
			} else if (victim instanceof net.minecraft.world.entity.Mob mob && mob.getTarget() == this.brain.body()) {
				this.rescued(player, name);
			} else {
				this.brain.reactions().react("kill", Map.of("hostile", name), player);
			}
		} else if (victim instanceof Animal) {
			boolean pet = victim instanceof TamableAnimal || name.equals("horse") || name.equals("fox") || name.equals("dolphin") || name.equals("panda") || name.equals("axolotl");
			if (pet) {
				this.brain.memoryOf(player).lose(Bond.Axis.AFFECTION, 0.8f);
			}
			this.witness(player, pet ? "killed_pet" : "killed_animal", Map.of("animal", name));
		} else if (name.equals("villager")) {
			this.brain.memoryOf(player).lose(Bond.Axis.TRUST, 3.0f);
			this.witness(player, "killed_villager", Map.of());
		}
	}

	private void rescued(ServerPlayer player, String from) {
		long day = WorldClock.day(this.brain.level());
		this.brain.remember(player, MemoryKind.RESCUE, from);
		this.brain.memoryOf(player).gain(Bond.Source.PROTECTION, Bond.Axis.TRUST, 3.0f, day);
		this.brain.memoryOf(player).gain(Bond.Source.PROTECTION, Bond.Axis.AFFECTION, 1.5f, day);
		this.brain.reactions().react("rescued", Map.of("hostile", from), player);
	}

	public void onFished(ServerPlayer player) {
		this.brain.activityOf(player).record(Activity.FISHING, 3.0);
		this.witness(player, "fish", Map.of());
	}

	/** A simple thing somebody did nearby, reacted to under its own name. */
	public void witness(ServerPlayer player, String reaction, Map<String, String> facts) {
		if (this.witnesses(player)) {
			this.brain.reactions().react(reaction, facts, player);
		}
	}

	public void onTamed(ServerPlayer player, String animal) {
		if (this.witnesses(player)) {
			this.brain.remember(player, MemoryKind.TAMED, animal);
			this.brain.reactions().react("tamed", Map.of("animal", animal), player);
		}
	}

	public void onPlayerHurt(ServerPlayer player, DamageSource source, float amount) {
		if (!this.witnesses(player)) {
			return;
		}
		if (amount >= 5.0f || player.getHealth() < player.getMaxHealth() * 0.4f) {
			String cause = source.getEntity() instanceof LivingEntity attacker ? Names.of(attacker.getType()) : source.getMsgId().equals("fall") ? "fall" : "accident";
			this.brain.reactions().react(cause.equals("fall") ? "player_fell" : "player_hurt", Map.of("cause", cause), player);
		} else if (source.getEntity() instanceof LivingEntity) {
			this.brain.activityOf(player).record(Activity.FIGHTING, 1.0);
			this.brain.emotions().feel(Emotion.WORRIED, 0.8f, 40, 1);
			this.brain.gaze().attend(player, 40, 1);
		}
	}

	public void onPlayerDied(ServerPlayer player, DamageSource source) {
		PlayerMemory memory = this.brain.memoryOf(player);
		memory.countDeath();
		memory.setDeathPlace(GlobalPos.of(player.level().dimension(), player.blockPosition()));
		if (this.witnesses(player)) {
			String cause = source.getEntity() instanceof LivingEntity attacker ? Names.of(attacker.getType()) : "accident";
			this.brain.remember(player, MemoryKind.PLAYER_DEATH, cause);
			this.brain.emotions().nudge(-0.5f, 0.3f);
			this.brain.reactions().react("player_died", Map.of("cause", cause), player);
		}
	}

	public void onHurtByPlayer(ServerPlayer player, float amount) {
		PlayerMemory memory = this.brain.memoryOf(player);
		memory.recordHurtHer(this.brain.time());
		memory.lose(Bond.Axis.TRUST, 2.0f + amount * 0.5f);
		memory.lose(Bond.Axis.AFFECTION, 1.5f + amount * 0.3f);
		this.brain.emotions().nudge(-0.35f, 0.3f);
		if (memory.timesHurtHer() == 3) {
			this.brain.remember(player, MemoryKind.HURT_BY_PLAYER, "you hit me");
		}
		if (this.brain.conversation() != null) {
			this.brain.conversation().close();
		}
		this.brain.reactions().react(memory.timesHurtHer() > 3 ? "hit_again" : "hit_by_player", Map.of(), player);
	}

	public void onHurt(DamageSource source) {
		this.brain.emotions().nudge(-0.15f, 0.3f);
		String cause = source.getEntity() instanceof LivingEntity attacker ? Names.of(attacker.getType()) : "accident";
		this.brain.reactions().react("hurt", Map.of("cause", cause), source.getEntity());
	}

	/** Loud or sudden things nearby. */
	public void onNoise(BlockPos pos, String reaction) {
		if (pos.closerToCenterThan(this.brain.body().position(), 20.0)) {
			this.brain.body().startle(Vec3.atCenterOf(pos));
			this.brain.reactions().react(reaction, Map.of(), null, pos);
		}
	}
}
