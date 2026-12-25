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
	private Stage s;

	@Override
	public void runTest(ClientGameTestContext ctx) {
		String[] scenes = {"look", "jab", "period", "ellipsis", "dash", "comma", "exclamation", "story", "boss"};
		boolean any = false;
		for (String x : scenes) any |= Stage.wanted(x);
		if (!any) return;
		Stage.quick(ctx);
		ctx.runOnClient(mc -> {
			mc.options.renderDistance().set(10);
			mc.options.cloudStatus().set(CloudStatus.FANCY);
			mc.options.fov().set(80);
			mc.options.guiScale().set(3);
		});
		try (TestSingleplayerContext game = ctx.worldBuilder().setUseConsistentSettings(false).adjustSettings(w -> {
			w.setSeed("fullstop");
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
			}
		}
	}

	private void place(int index, float yaw, float pitch) {
		this.s.cmd("spreadplayers " + index * 400 + " 0 0 30 false @p");
		this.s.wait(4);
		this.s.as("tp @s ~ ~ ~ " + yaw + " " + pitch);
		this.s.game.getClientWorld().waitForChunksRender(2400);
		this.s.wait(10);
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
				ctx.getInput().pressKey(o -> o.keyInventory);
				s.wait(5);
				s.shot("inventory");
				ctx.setScreen(() -> null);
			}
			case "jab" -> {
				this.place(1, 0, 5);
				s.hero();
				s.wait(60);
				s.as("summon iron_golem ^ ^ ^3 {NoAI:1b,Rotation:[180f,0f]}");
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
				s.as("summon ravager ^ ^ ^4 {NoAI:1b,Rotation:[180f,0f]}");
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
				s.as("tp @s ~ ~ ~ facing entity @e[type=fullstop:run_on,limit=1,sort=nearest] eyes");
				s.wait(3);
				ctx.getInput().holdKeyFor(s.mapping(Move.PERIOD), 14);
				for (int i = 0; i < 18; i++) {
					s.wait(i < 6 ? 2 : 5);
					s.shot("finish");
				}
			}
			default -> {
			}
		}
		s.view(CameraType.FIRST_PERSON);
	}
}
