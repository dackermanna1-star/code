package dev.fullstop.test;

import dev.fullstop.Config;
import dev.fullstop.Hero;
import dev.fullstop.ModContent;
import dev.fullstop.Move;
import dev.fullstop.entity.RunOnEntity;
import java.util.List;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Does the hero actually do what the README says? */
@SuppressWarnings("UnstableApiUsage")
public class RulesTest implements FabricClientGameTest {
	private Stage s;

	@Override
	public void runTest(ClientGameTestContext ctx) {
		if (!Stage.wanted("rules")) return;
		Stage.quick(ctx);
		ctx.getInput().resizeWindow(427, 240);
		try (TestSingleplayerContext game = ctx.worldBuilder().create()) {
			this.s = new Stage(ctx, game);
			this.s.prefix = "rules_";
			game.getClientWorld().waitForChunksRender();
			this.s.cmd("gamemode survival @a");
			this.s.cmd("gamerule spawn_mobs false");
			this.s.cmd("difficulty hard");
			this.run(ctx);
		}
	}

	private void home() {
		this.s.cmd("kill @e[type=!player]");
		this.s.cmd("tp @p 0.5 -60 0.5 0 0");
		this.s.wait(4);
	}

	private long alive(EntityType<?> type) {
		return this.s.server((p, l) -> l.getEntities(type, new AABB(-300, -80, -300, 300, 320, 300), e -> e.isAlive()).stream().count());
	}

	private boolean air(int x, int y, int z) {
		return this.s.server((p, l) -> l.getBlockState(new BlockPos(x, y, z)).isAir());
	}

	private void rested() {
		// cooldowns live on both sides; dying in place is the cheap way to clear neither, so just wait them out
		this.s.wait(24);
	}

	private void run(ClientGameTestContext ctx) {
		// not a hero yet: keys must do nothing
		this.home();
		this.s.key(Move.EXCLAMATION);
		this.s.wait(20);
		this.s.check(this.s.server((p, l) -> !Hero.is(p) && p.getY() < -59.9), "powers do nothing before transforming");
		this.s.check(this.s.server((p, l) -> Math.abs(p.getAttributeValue(Attributes.MOVEMENT_SPEED) - 0.1) < 0.02), "normal speed before transforming");

		// transform by key requires the sigil
		ctx.getInput().pressKey(dev.fullstop.client.HeroInput.transform);
		this.s.wait(5);
		this.s.check(this.s.server((p, l) -> !Hero.is(p)), "cannot transform without a sigil");
		this.s.cmd("give @p fullstop:sigil");
		this.s.wait(3);
		ctx.getInput().pressKey(dev.fullstop.client.HeroInput.transform);
		ctx.waitFor(mc -> Hero.is(mc.player), 60);
		this.s.check(this.s.server((p, l) -> Hero.is(p)), "transforms with a sigil, and the client knows");
		for (int i = 0; i < 4; i++) {
			ctx.getInput().pressKey(dev.fullstop.client.HeroInput.transform);
			this.s.wait(2);
		}
		this.s.check(this.s.server((p, l) -> Hero.is(p)), "hammering the key does not flicker in and out");
		this.s.cmd("clear @p");
		this.s.wait(40);

		// one punch
		this.home();
		this.s.cmd("summon warden 0.5 -60 3.0 {NoAI:1b}");
		this.s.wait(6);
		ctx.getInput().pressMouse(0);
		this.s.wait(3);
		this.s.check(this.alive(EntityType.WARDEN) == 0, "a warden dies to one bare-handed punch");

		// invulnerable, but not to /kill
		this.home();
		this.s.cmd("damage @p 10000 minecraft:player_explosion");
		this.s.cmd("tp @p 0.5 60 0.5 0 0");
		this.s.wait(90);
		this.s.check(this.s.server((p, l) -> p.isAlive() && p.getHealth() == p.getMaxHealth() && p.getY() < -58), "survives explosions and a 120 block fall unharmed");

		// Period: tunnel, no drops, chest and villager spared, zombies not
		this.home();
		this.s.cmd("fill -6 -60 20 6 -50 50 stone");
		this.s.cmd("setblock 0 -59 30 chest");
		this.s.cmd("fill -1 -60 39 1 -58 41 air");
		this.s.cmd("summon villager 0.5 -60 12.5 {NoAI:1b}");
		this.s.cmd("summon zombie 0.5 -60 14.5 {NoAI:1b,PersistenceRequired:1b}");
		this.s.cmd("summon zombie 0.5 -60 40.5 {NoAI:1b,PersistenceRequired:1b}");
		this.s.wait(5);
		ctx.getInput().holdKeyFor(this.s.mapping(Move.PERIOD), 66);
		this.s.wait(30);
		this.s.check(this.air(0, -58, 25) && this.air(0, -57, 45), "a charged Period bores through 30 blocks of stone");
		this.s.check(this.s.server((p, l) -> l.getBlockState(new BlockPos(0, -59, 30)).is(Blocks.CHEST)), "the chest in its path is untouched");
		this.s.check(this.alive(EntityType.VILLAGER) == 1, "the villager in its path is spared");
		this.s.check(this.alive(EntityType.ZOMBIE) == 0, "zombies in its path are not, even inside the rock");
		this.s.check(this.s.server((p, l) -> l.getEntities(EntityType.ITEM, new AABB(-40, -64, -5, 40, 0, 140), (ItemEntity i) -> i.getItem().is(net.minecraft.world.item.Items.COBBLESTONE)).isEmpty()), "no storm of item drops");
		this.s.check(this.s.server((p, l) -> l.getBlockState(new BlockPos(0, -64, 25)).is(Blocks.BEDROCK)), "bedrock holds");

		// Ellipsis
		this.home();
		this.s.cmd("fill -30 -63 1 30 -60 150 air");
		this.s.cmd("fill -30 -63 1 30 -61 150 stone");
		this.rested();
		this.s.cmd("summon zombie 0.5 -60 5.5 {NoAI:1b}");
		this.s.cmd("summon zombie 0.5 -60 20.5 {NoAI:1b}");
		this.s.wait(3);
		ctx.getInput().holdKeyFor(this.s.mapping(Move.ELLIPSIS), 20);
		this.s.wait(8);
		this.s.wait(24);
		this.s.check(this.alive(EntityType.ZOMBIE) == 0, "Ellipsis clears near targets, then its dots reach the far one");

		// Em Dash
		this.home();
		this.s.cmd("fill -30 -63 1 30 -61 150 stone");
		this.s.cmd("fill -30 -60 1 30 -40 150 air");
		this.s.cmd("summon zombie 0.5 -60 10.5 {NoAI:1b}");
		this.s.wait(3);
		this.s.key(Move.EM_DASH);
		this.s.wait(6);
		double z = this.s.server((p, l) -> p.getZ());
		this.s.check(z > 22 && z < 36, "Em Dash covers ~28 blocks (got " + String.format("%.1f", z) + ")");
		this.s.check(this.alive(EntityType.ZOMBIE) == 1, "what it passed is still standing, briefly");
		this.s.wait(14);
		this.s.check(this.alive(EntityType.ZOMBIE) == 0, "and then it is not");

		// Comma
		this.home();
		this.s.cmd("summon zombie 0.5 -60 12.5 {PersistenceRequired:1b}");
		this.s.cmd("summon zombie 3.5 -60 2.5 {NoAI:1b,PersistenceRequired:1b}");
		this.s.wait(10);
		this.s.key(Move.COMMA);
		this.s.wait(12);
		Vec3 before = this.s.server((p, l) -> l.getEntities(EntityType.ZOMBIE, new AABB(-5, -64, 5, 5, 0, 40), Entity::isAlive).getFirst().position());
		this.s.wait(30);
		Vec3 after = this.s.server((p, l) -> l.getEntities(EntityType.ZOMBIE, new AABB(-5, -64, 5, 5, 0, 40), Entity::isAlive).getFirst().position());
		this.s.check(before.equals(after), "Comma freezes a zombie mid-step");
		this.s.server((p, l) -> {
			dev.fullstop.HeroServer.jab(p, l.getEntities(EntityType.ZOMBIE, new AABB(-5, -64, 5, 5, 0, 40), Entity::isAlive).getFirst());
			return 0;
		});
		this.s.wait(5);
		this.s.check(this.alive(EntityType.ZOMBIE) == 2, "a blow landed in stopped time waits");
		this.s.key(Move.COMMA);
		this.s.wait(5);
		this.s.check(this.alive(EntityType.ZOMBIE) == 1, "and connects when time resumes");

		// Exclamation
		this.home();
		this.s.cmd("fill -30 -63 -30 30 -61 30 stone");
		this.s.cmd("summon zombie 6.5 -60 6.5 {NoAI:1b}");
		this.s.key(Move.EXCLAMATION);
		this.s.wait(12);
		double top = this.s.server((p, l) -> p.getY());
		this.s.check(top > -48, "Exclamation leaps (reached " + String.format("%.1f", top + 60) + " blocks)");
		this.s.wait(50);
		this.s.check(this.alive(EntityType.ZOMBIE) == 0, "and the landing is felt nearby");
		this.s.check(this.s.server((p, l) -> {
			int n = 0;
			for (BlockPos b : BlockPos.betweenClosed(-12, -61, -12, 12, -61, 12)) if (l.getBlockState(b).isAir()) n++;
			return n;
		}) > 60, "leaving a crater");

		// terrain off
		this.home();
		Config.get().terrainDamage = false;
		this.s.cmd("fill -6 -60 20 6 -50 40 stone");
		this.s.wait(30);
		ctx.getInput().holdKeyFor(this.s.mapping(Move.PERIOD), 66);
		this.s.wait(25);
		this.s.check(!this.air(0, -58, 25), "terrainDamage=false keeps every block");
		Config.get().terrainDamage = true;
		this.s.cmd("fill -6 -60 20 6 -50 40 air");

		// the boss: ordinary weapons barely matter, one punch does
		this.home();
		this.s.cmd("fill -30 -63 -30 30 -61 30 stone");
		this.s.cmd("summon fullstop:run_on 0.5 -60 12.5 {NoAI:1b}");
		this.s.wait(4);
		RunOnEntity[] boss = new RunOnEntity[1];
		this.s.server((p, l) -> {
			boss[0] = l.getEntities(ModContent.RUN_ON, new AABB(-40, -64, -40, 40, 20, 60), e -> true).getFirst();
			boss[0].hurtServer(l, l.damageSources().generic(), 5000);
			return 0;
		});
		this.s.check(boss[0].isAlive() && boss[0].getHealth() > 980, "The Run-On shrugs off 5000 ordinary damage (" + boss[0].getHealth() + " left)");
		this.s.server((p, l) -> {
			dev.fullstop.HeroServer.jab(p, boss[0]);
			return 0;
		});
		this.s.wait(3);
		this.s.check(boss[0].isDeadOrDying() && !boss[0].isRemoved(), "one punch, and it begins to come apart");
		this.s.wait(70);
		this.s.check(boss[0].isRemoved(), "and is gone");
		this.s.check(this.s.server((p, l) -> !l.getEntities(EntityType.ITEM, new AABB(-60, -64, -60, 60, 20, 90), (ItemEntity i) -> i.getItem().is(net.minecraft.world.item.Items.NETHER_STAR)).isEmpty()
			|| p.getInventory().hasAnyMatching(i -> i.is(net.minecraft.world.item.Items.NETHER_STAR))), "it leaves loot");

		// End of Story
		this.home();
		this.s.cmd("weather rain");
		this.s.cmd("tp @p 0.5 -60 0.5 0 -4");
		this.s.cmd("summon zombie 0.5 -52 95.5 {NoAI:1b,NoGravity:1b,PersistenceRequired:1b}");
		this.s.cmd("setblock -4 -57 -3 oak_leaves[distance=1,persistent=false]");
		this.s.cmd("setblock -5 -57 -3 oak_leaves[persistent=true]");
		this.s.wait(5);
		this.s.key(Move.END_OF_STORY);
		this.s.wait(40);
		this.s.check(this.s.server((p, l) -> Math.abs(p.getZ() - 0.5) < 0.6), "rooted during the wind-up");
		this.s.wait(70);
		this.s.check(this.air(-4, -57, -3) && !this.air(-5, -57, -3), "the wind-up strips wild leaves but not planted ones");
		this.s.check(this.alive(EntityType.ZOMBIE) == 0, "End of Story reaches 95 blocks out");
		this.s.check(this.s.server((p, l) -> !l.isRaining() || l.getRainLevel(1) < 0.9F), "and the weather clears");

		// death and return
		this.s.cmd("gamerule immediate_respawn true");
		this.s.cmd("kill @p");
		this.s.wait(20);
		this.s.check(this.s.server((p, l) -> p.isAlive() && Hero.is(p)), "/kill still works, and you come back as the hero");
		this.s.cmd("fullstop revert @a");
		this.s.wait(6);
		this.s.check(this.s.server((p, l) -> Math.abs(p.getAttributeValue(Attributes.MOVEMENT_SPEED) - 0.1) < 0.02 && p.getAttributeValue(Attributes.STEP_HEIGHT) < 0.7), "reverting restores an ordinary body");
		this.s.cmd("damage @p 4 minecraft:generic");
		this.s.wait(2);
		this.s.check(this.s.server((p, l) -> p.getHealth() < p.getMaxHealth()), "that can be hurt again");
		System.out.println("[fullstop-test] all rules hold");
	}
}
