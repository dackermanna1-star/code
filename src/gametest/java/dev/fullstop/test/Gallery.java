package dev.fullstop.test;

import dev.fullstop.Move;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.CameraType;
import net.minecraft.client.CloudStatus;

/** Plays every move in a generated world and photographs it. */
@SuppressWarnings("UnstableApiUsage")
public class Gallery implements FabricClientGameTest {
	/** Quick preview on a flat world with a stone wall to hit. */
	private static final boolean FLAT = Boolean.getBoolean("fullstop.flat");

	private Stage s;

	@Override
	public void runTest(ClientGameTestContext ctx) {
		String[] scenes = {"look", "poses", "states", "jab", "period", "ellipsis", "dash", "comma", "exclamation", "story", "clouds", "boss"};
		boolean any = false;
		for (String x : scenes) any |= Stage.wanted(x);
		if (!any) return;
		Stage.quick(ctx);
		ctx.runOnClient(mc -> {
			mc.options.renderDistance().set(Integer.getInteger("fullstop.distance", 6));
			mc.options.cloudStatus().set(CloudStatus.FANCY);
			mc.options.fov().set(80);
			mc.options.guiScale().set(Integer.getInteger("fullstop.gui", 2));
		});
		this.loading(ctx, true);
		try (TestSingleplayerContext game = ctx.worldBuilder().setUseConsistentSettings(FLAT).adjustSettings(w -> {
			if (!FLAT) w.setSeed("fullstop");
			w.setAllowCommands(true);
		}).create()) {
			this.s = new Stage(ctx, game);
			this.s.cmd("gamemode creative @a");
			this.s.cmd("time set 4200");
			this.s.cmd("weather clear");
			this.s.cmd("gamerule advance_time false");
			this.s.cmd("gamerule spawn_mobs false");
			this.s.cmd("gamerule send_command_feedback false");
			this.s.cmd("kill @e[type=!player]");
			for (String x : scenes) {
				if (!Stage.wanted(x)) continue;
				this.s.prefix = x + "_";
				this.scene(x, ctx);
				long worst = this.s.game.getServer().computeOnServer(server -> java.util.Arrays.stream(server.getTickTimesNanos()).max().orElse(0));
				System.out.printf("[fullstop-test] %s: worst server tick in the last 100 was %.1f ms%n", x, worst / 1e6);
			}
		}
	}

	/** Stands the player on the flattest dry patch of the nearest meadow, facing the tallest thing around. */
	private void place(int index, float yaw, float pitch) {
		this.loading(this.s.ctx, true);
		this.find(index, yaw, pitch);
		this.loading(this.s.ctx, false);
		this.s.wait(4);
	}

	/** Terrain loads far quicker behind a tiny window. */
	private void loading(ClientGameTestContext ctx, boolean on) {
		int w = on ? 320 : Integer.getInteger("fullstop.width", 854);
		Pace.slice = on ? 150_000_000L : 25_000_000L;
		ctx.getInput().resizeWindow(w, w * 9 / 16);
	}

	private void find(int index, float yaw, float pitch) {
		if (FLAT) {
			this.s.cmd("tp @p 0.5 -60 0.5 " + yaw + " " + pitch);
			for (int i = 0; i < 5; i++) this.s.cmd("fill " + (-30 + i * 3) + " " + (-60 + i * 3) + " " + (34 + i * 3) + " " + (30 - i * 3) + " " + (-58 + i * 3) + " 64 " + (i == 4 ? "grass_block" : i == 3 ? "dirt" : "stone"));
			this.s.wait(6);
			this.terrain();
			return;
		}
		net.minecraft.core.BlockPos spot = this.s.game.getServer().computeOnServer(server -> {
			var level = server.overworld();
			var found = level.findClosestBiome3d(b -> b.is(net.minecraft.world.level.biome.Biomes.MEADOW), new net.minecraft.core.BlockPos(index * 700, 70, 0), 3000, 64, 64);
			net.minecraft.core.BlockPos c = found == null ? new net.minecraft.core.BlockPos(index * 700, 70, 0) : found.getFirst();
			net.minecraft.core.BlockPos best = c;
			int low = Integer.MAX_VALUE;
			for (int x = -32; x <= 32; x += 16) for (int z = -32; z <= 32; z += 16) {
				int min = 999, max = -999;
				for (int dx = -14; dx <= 14; dx += 7) for (int dz = -8; dz <= 32; dz += 8) {
					level.getChunk(c.offset(x + dx, 0, z + dz));
					int h = level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.WORLD_SURFACE, c.getX() + x + dx, c.getZ() + z + dz);
					if (level.getBlockState(new net.minecraft.core.BlockPos(c.getX() + x + dx, h - 1, c.getZ() + z + dz)).liquid()) max = 400;
					min = Math.min(min, h);
					max = Math.max(max, h);
				}
				if (max - min < low) {
					low = max - min;
					best = new net.minecraft.core.BlockPos(c.getX() + x, level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, c.getX() + x, c.getZ() + z), c.getZ() + z);
				}
			}
			return best;
		});
		this.s.cmd("tp @p " + (spot.getX() + 0.5) + " " + spot.getY() + " " + (spot.getZ() + 0.5) + " " + yaw + " " + pitch);
		this.s.wait(6);
		this.terrain();
		float turn = this.s.server((p, l) -> {
			float best = yaw;
			double top = -999;
			for (int a = 0; a < 360; a += 15) {
				double sum = 0;
				for (int d = 35; d <= 95; d += 12) {
					var at = p.position().add(net.minecraft.world.phys.Vec3.directionFromRotation(0, a).scale(d));
					sum += l.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.WORLD_SURFACE, (int) at.x, (int) at.z);
				}
				if (sum > top) {
					top = sum;
					best = a;
				}
			}
			return best;
		});
		this.s.as("tp @s ~ ~ ~ " + turn + " " + pitch);
		this.s.cmd("kill @e[type=!player]");
		this.s.wait(4);
	}

	/** The harness' own check wants a square of chunks, but past a view distance of 6 the server only sends a disc. */
	private void terrain() {
		this.s.ctx.waitFor(mc -> {
			int d = mc.options.getEffectiveRenderDistance();
			return mc.level.getChunkSource().getLoadedChunksCount() >= Math.PI * d * d && mc.levelRenderer.hasRenderedAllSections();
		}, 2400);
	}

	private void scene(String name, ClientGameTestContext ctx) {
		Stage s = this.s;
		switch (name) {
			case "look" -> {
				this.place(0, 30, 5);
				s.view(CameraType.THIRD_PERSON_FRONT);
				s.cmd("fullstop become @a");
				for (int i = 0; i < 5; i++) {
					s.wait(i == 0 ? 6 : 4);
					s.shot("transform");
				}
				s.wait(50);
				s.shot("front");
				s.view(CameraType.THIRD_PERSON_BACK);
				s.wait(5);
				s.shot("back");
				ctx.getInput().holdControl();
				ctx.getInput().holdKey(o -> o.keyUp);
				for (int i = 0; i < 3; i++) {
					s.wait(18);
					s.shot("run");
				}
				s.view(CameraType.FIRST_PERSON);
				s.wait(4);
				s.shot("run_fp");
				ctx.getInput().releaseKey(o -> o.keyUp);
				ctx.getInput().releaseControl();
				s.wait(20);
				s.shot("idle_fp");
				s.cmd("gamemode survival @a");
				for (String i : new String[]{"sigil", "unfinished_sentence", "run_on_spawn_egg"}) s.cmd("give @p fullstop:" + i);
				s.wait(4);
				ctx.getInput().pressKey(o -> o.keyInventory);
				s.wait(5);
				s.shot("inventory");
				ctx.setScreen(() -> null);
			}
			case "poses" -> {
				this.place(1, 0, 0);
				s.hero();
				ctx.runOnClient(mc -> mc.options.hideGui = true);
				s.wait(110);
				Orbit.set(140, 8, 3.2F, 1.05F);
				s.view(CameraType.THIRD_PERSON_BACK);
				s.wait(2);
				s.shot("idle_front");
				Orbit.set(-60, 8, 3.2F, 1.05F);
				s.wait(2);
				s.shot("idle_side");
				Orbit.set(90, 5, 3.6F, 1.0F);
				ctx.getInput().holdControl();
				ctx.getInput().holdKey(o -> o.keyUp);
				s.wait(8);
				for (int i = 0; i < 3; i++) {
					s.wait(2);
					s.shot("run");
				}
				ctx.getInput().releaseKey(o -> o.keyUp);
				ctx.getInput().releaseControl();
				s.wait(20);
				Orbit.set(70, 6, 3.6F, 1.0F);
				for (int k = 0; k < 2; k++) {
					ctx.getInput().pressMouse(0);
					for (int i = 0; i < 4; i++) {
						s.wait(1);
						s.shot("jab");
					}
					s.wait(8);
				}
				Orbit.set(110, 4, 3.8F, 1.0F);
				ctx.getInput().holdKey(s.mapping(Move.PERIOD));
				s.wait(30);
				s.shot("charge");
				ctx.getInput().releaseKey(s.mapping(Move.PERIOD));
				for (int i = 0; i < 3; i++) {
					s.wait(2);
					s.shot("period");
				}
				s.wait(40);
				ctx.getInput().holdKey(s.mapping(Move.ELLIPSIS));
				s.wait(9);
				s.shot("flurry");
				s.wait(3);
				s.shot("flurry");
				ctx.getInput().releaseKey(s.mapping(Move.ELLIPSIS));
				s.wait(60);
				Orbit.set(90, 0, 6F, 1.0F);
				s.key(Move.EXCLAMATION);
				for (int i = 0; i < 6; i++) {
					s.wait(3);
					s.shot("leap");
				}
				Orbit.off();
				ctx.runOnClient(mc -> mc.options.hideGui = false);
			}
			case "states" -> {
				this.place(1, 0, 0);
				s.hero();
				ctx.runOnClient(mc -> mc.options.hideGui = true);
				s.wait(20);
				s.view(CameraType.THIRD_PERSON_BACK);
				Orbit.set(130, 8, 3.4F, 1.0F);
				ctx.getInput().holdKey(o -> o.keyShift);
				s.wait(8);
				s.shot("crouch");
				ctx.getInput().pressMouse(0);
				s.wait(2);
				s.shot("crouch_jab");
				ctx.getInput().releaseKey(o -> o.keyShift);
				s.cmd("item replace entity @p weapon.mainhand with diamond_sword");
				s.wait(8);
				s.shot("sword");
				ctx.getInput().pressMouse(0);
				s.wait(2);
				s.shot("sword_swing");
				s.cmd("item replace entity @p weapon.mainhand with bow");
				s.cmd("give @p arrow");
				s.wait(5);
				ctx.getInput().holdMouse(1);
				s.wait(15);
				s.shot("bow");
				ctx.getInput().releaseMouse(1);
				s.cmd("clear @p");
				s.cmd("item replace entity @p armor.head with diamond_helmet");
				s.cmd("item replace entity @p armor.chest with diamond_chestplate");
				s.wait(5);
				s.shot("armor");
				s.cmd("clear @p");
				s.as("summon oak_boat ~ ~ ~1");
				s.wait(3);
				s.cmd("ride @p mount @e[type=oak_boat,limit=1]");
				s.wait(8);
				s.shot("boat");
				s.cmd("ride @p dismount");
				s.cmd("kill @e[type=oak_boat]");
				s.as("fill ~-6 ~ ~-6 ~6 ~5 ~60 water");
				s.wait(4);
				s.as("tp @s ~ ~2 ~ 0 0");
				s.wait(4);
				ctx.getInput().holdControl();
				ctx.getInput().holdKey(o -> o.keyUp);
				for (int i = 0; i < 2; i++) {
					s.wait(9);
					s.shot("swim");
				}
				ctx.getInput().releaseKey(o -> o.keyUp);
				ctx.getInput().releaseControl();
				s.as("tp @s ~ ~120 ~");
				s.cmd("item replace entity @p armor.chest with elytra");
				s.cmd("gamemode survival @p");
				s.wait(6);
				ctx.getInput().holdKeyFor(o -> o.keyJump, 3);
				s.wait(14);
				s.shot("elytra");
				s.wait(10);
				s.shot("elytra");
				Orbit.off();
				ctx.runOnClient(mc -> mc.options.hideGui = false);
			}
			case "jab" -> {
				this.place(1, 0, 5);
				s.hero();
				s.wait(60);
				s.as("summon iron_golem ^ ^ ^3 {Rotation:[180f,0f]}");
				s.wait(5);
				s.shot("before");
				ctx.getInput().pressMouse(0);
				for (int i = 0; i < 6; i++) {
					s.shot("fp");
					s.wait(1);
				}
				s.wait(6);
				s.shot("fp_after");
				s.view(CameraType.THIRD_PERSON_BACK);
				s.as("summon ravager ^ ^ ^4 {Rotation:[180f,0f]}");
				s.wait(8);
				ctx.getInput().pressMouse(0);
				for (int i = 0; i < 6; i++) {
					s.shot("tp");
					s.wait(1);
				}
				s.view(CameraType.FIRST_PERSON);
			}
			case "period" -> {
				this.place(2, 0, 2);
				s.hero();
				s.wait(60);
				for (int pass = 0; pass < 2; pass++) {
					s.view(pass == 0 ? CameraType.THIRD_PERSON_BACK : CameraType.FIRST_PERSON);
					ctx.getInput().holdKey(s.mapping(Move.PERIOD));
					s.wait(22);
					s.shot("charge");
					s.wait(46);
					s.shot("full");
					ctx.getInput().releaseKey(s.mapping(Move.PERIOD));
					for (int i = 0; i < 9; i++) {
						s.wait(i < 5 ? 1 : 3);
						s.shot("release");
					}
					s.wait(40);
					s.shot("after");
					s.as("tp @s ~ ~ ~ 90 -2");
					s.wait(10);
				}
			}
			case "ellipsis" -> {
				this.place(3, 0, 5);
				s.hero();
				s.wait(60);
				for (int pass = 0; pass < 2; pass++) {
					s.view(pass == 0 ? CameraType.THIRD_PERSON_BACK : CameraType.FIRST_PERSON);
					ctx.getInput().holdKey(s.mapping(Move.ELLIPSIS));
					s.wait(12);
					s.shot("flurry");
					s.wait(7);
					s.shot("flurry");
					ctx.getInput().releaseKey(s.mapping(Move.ELLIPSIS));
					for (int i = 0; i < 11; i++) {
						s.wait(3);
						s.shot("dots");
					}
					s.wait(80);
					s.as("tp @s ~ ~ ~ 180 5");
				}
			}
			case "dash" -> {
				this.place(4, 0, 0);
				s.hero();
				s.wait(60);
				s.view(CameraType.THIRD_PERSON_BACK);
				for (int i = 6; i < 26; i += 4) s.as("summon husk ^" + (i % 3 - 1) + " ^ ^" + i + " {NoAI:1b,Rotation:[180f,0f]}");
				s.wait(4);
				s.key(Move.EM_DASH);
				for (int i = 0; i < 10; i++) {
					s.shot("dash");
					s.wait(2);
				}
			}
			case "comma" -> {
				this.place(5, 0, 4);
				s.hero();
				s.wait(60);
				for (int i = 0; i < 5; i++) s.as("summon husk ^" + (i * 3 - 6) + " ^ ^" + (7 + i % 2 * 4) + " {PersistenceRequired:1b}");
				s.as("summon tnt ^3 ^4 ^9 {fuse:80}");
				s.wait(12);
				s.key(Move.COMMA);
				for (int i = 0; i < 6; i++) {
					s.wait(4);
					s.shot("stop");
				}
				s.view(CameraType.THIRD_PERSON_FRONT);
				s.wait(10);
				s.shot("still");
				s.view(CameraType.FIRST_PERSON);
				s.key(Move.COMMA);
				s.wait(6);
				s.shot("resume");
			}
			case "exclamation" -> {
				this.place(6, 0, 10);
				s.hero();
				s.wait(60);
				s.view(CameraType.THIRD_PERSON_BACK);
				s.key(Move.EXCLAMATION);
				for (int i = 0; i < 26; i++) {
					s.wait(i < 8 ? 3 : 1);
					s.shot("slam");
				}
				s.wait(40);
				s.shot("crater");
				s.as("tp @s ~-20 ~14 ~-20 facing entity @s");
				s.as("tp @s ~ ~ ~ -45 35");
				s.wait(20);
				s.shot("crater_above");
			}
			case "story" -> {
				this.place(7, 0, -14);
				s.hero();
				s.wait(60);
				s.key(Move.END_OF_STORY);
				for (int i = 0; i < 9; i++) {
					s.wait(8);
					s.shot("windup");
				}
				for (int i = 0; i < 14; i++) {
					s.wait(i < 8 ? 2 : 5);
					s.shot("release");
				}
				s.wait(30);
				s.shot("after");
				s.as("tp @s ~ ~ ~ 0 -50");
				s.wait(10);
				s.shot("sky");
			}
			case "clouds" -> {
				this.place(7, 0, -62);
				s.hero();
				// thickest patch of vanilla's cloud texture
				s.cmd("tp @p 396.5 100 560.5 0 -50");
				s.wait(3);
				s.cmd("setblock 396 99 560 stone");
				s.cmd("tp @p 396.5 100 560.5 0 -50");
				this.terrain();
				s.wait(40);
				s.shot("before");
				s.key(Move.END_OF_STORY);
				s.wait(78);
				for (int i = 0; i < 5; i++) {
					s.wait(9);
					s.shot("parting");
				}
				s.wait(90);
				s.shot("after");
			}
			case "boss" -> {
				this.place(8, 0, -12);
				s.hero();
				s.cmd("gamemode survival @a");
				s.cmd("difficulty normal");
				s.wait(60);
				s.cmd("give @p fullstop:unfinished_sentence");
				s.wait(3);
				ctx.getInput().pressMouse(1);
				for (int i = 0; i < 5; i++) {
					s.wait(8);
					s.shot("roar");
				}
				s.cmd("clear @p");
				for (int i = 0; i < 8; i++) {
					s.wait(10);
					s.as("tp @s ~ ~ ~ facing entity @e[type=fullstop:run_on,limit=1,sort=nearest] eyes");
					s.wait(1);
					s.shot("fight");
				}
				s.view(CameraType.THIRD_PERSON_BACK);
				for (int i = 0; i < 6; i++) {
					Orbit.set(100 + i * 25, 6, 9, 2.2F);
					s.wait(9);
					s.shot("wide");
				}
				Orbit.set(75, 4, 9, 2);
				s.as("tp @s ~ ~ ~ facing entity @e[type=fullstop:run_on,limit=1,sort=nearest] eyes");
				s.wait(3);
				ctx.getInput().holdKeyFor(s.mapping(Move.PERIOD), 14);
				for (int i = 0; i < 18; i++) {
					s.wait(i < 6 ? 2 : 5);
					s.shot("finish");
				}
				Orbit.off();
			}
			default -> {
			}
		}
		s.view(CameraType.FIRST_PERSON);
	}
}
