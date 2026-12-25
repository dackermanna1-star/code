package dev.arcadecraft.client.screen;

import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.sim.HoopsSim;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;

public final class HoopsScreen extends MachineScreen<BasketballBlockEntity> {
	/** Share of the screen width that covers the whole aiming range. */
	private static final float AIM_SPAN = 0.5F;
	private static final int METER_WIDTH = 12;
	private static final int METER_HEIGHT = 96;

	HoopsScreen(BasketballBlockEntity machine) {
		super(machine, 0xFFFF7A2C);
	}

	@Override
	protected float axisX() {
		return Mth.clamp(0.5F + (mouseX() - 0.5F) / AIM_SPAN, 0, 1);
	}

	@Override
	protected float axisY() {
		return Mth.clamp(1 - mouseY(), 0, 1);
	}

	@Override
	protected void renderHud(GuiGraphics graphics, SessionView view) {
		HoopsSim sim = (HoopsSim) view.sim();
		int seconds = sim.secondsLeft();
		ArcadeGui.chip(graphics, font, width / 2 - 60, 6, Component.translatable("gui.arcadecraft.score"), Integer.toString(sim.score()), ArcadeGui.GOLD);
		ArcadeGui.chip(graphics, font, width / 2, 6, Component.translatable("gui.arcadecraft.time"), Integer.toString(seconds), seconds > 10 ? ArcadeGui.GREEN : ArcadeGui.RED);
		ArcadeGui.chip(graphics, font, width / 2 + 60, 6, Component.translatable("gui.arcadecraft.streak"), Integer.toString(sim.streak()), sim.onFire() ? 0xFFFF7A2C : 0xFF8CF0FF);
		if (!sim.isHolding()) {
			return;
		}
		int x = Math.min(width - 40, width / 2 + 110);
		int bottom = height / 2 + METER_HEIGHT / 2;
		ArcadeGui.panel(graphics, x - 3, bottom - METER_HEIGHT - 3, METER_WIDTH + 6, METER_HEIGHT + 6, 0xFFFF7A2C);
		int filled = Math.round(sim.chargeLevel() * METER_HEIGHT);
		for (int i = 0; i < filled; i++) {
			float level = i / (float) METER_HEIGHT;
			int color = level < 0.5F ? mix(0xFF3DDC58, 0xFFFFD02E, level * 2) : mix(0xFFFFD02E, 0xFFFF3B45, level * 2 - 1);
			graphics.fill(x, bottom - i - 1, x + METER_WIDTH, bottom - i, color);
		}
		if (sim.showsIdealCharge()) {
			int mark = bottom - Math.round(sim.idealCharge() * METER_HEIGHT);
			graphics.fill(x - 4, mark - 1, x + METER_WIDTH + 4, mark + 1, 0xFFFFFFFF);
		}
		graphics.drawCenteredString(font, Component.translatable("gui.arcadecraft.power"), x + METER_WIDTH / 2, bottom + 7, ArcadeGui.TEXT);
	}

	private static int mix(int from, int to, float t) {
		return ARGB.srgbLerp(t, from, to);
	}

	@Override
	protected String board() {
		return BasketballBlockEntity.board(machine.difficulty());
	}

	@Override
	protected Component controls() {
		return Component.translatable("gui.arcadecraft.controls.basketball_arcade");
	}
}
