package dev.ashlar.hud;

import org.jspecify.annotations.Nullable;

import dev.ashlar.anim.Spring;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices.CrosshairColor;
import dev.ashlar.config.Choices.CrosshairStyle;
import dev.ashlar.draw.Canvas;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.client.AttackIndicatorStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.CrossbowItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TridentItem;
import net.minecraft.world.item.component.AttackRange;
import net.minecraft.world.phys.HitResult;

/**
 * The crosshair, built from rectangles that land on whole screen pixels.
 *
 * <p>Feedback stays within what vanilla reveals: whether something is in reach, the attack charge,
 * how far a bow is drawn, and the hurt flash of the entity under the crosshair.
 */
public final class CrosshairView {
	private static final float SLOW_WEAPON = 5.0F;
	private static final int METER_WIDTH = 15;

	private final Spring reach = new Spring(35.0F);
	private final Spring kick = new Spring(55.0F);
	private int lastHurtTime;

	/** What the crosshair reacts to; all values 0..1. */
	private record Feedback(float reach, float kick, float charge, float draw, boolean ready) {
		private static final Feedback NONE = new Feedback(1.0F, 0.0F, 1.0F, 0.0F, false);
	}

	void draw(GuiGraphics graphics, Minecraft minecraft) {
		LocalPlayer player = minecraft.player;

		if (player != null) {
			this.draw(graphics, minecraft, this.observe(minecraft, player), graphics.guiWidth() / 2.0F, graphics.guiHeight() / 2.0F);
		}
	}

	/** Draws the configured crosshair without a world, for the settings screen. */
	public void drawPreview(GuiGraphics graphics, float centerX, float centerY) {
		this.draw(graphics, Minecraft.getInstance(), Feedback.NONE, centerX, centerY);
	}

	private Feedback observe(Minecraft minecraft, LocalPlayer player) {
		boolean chargeMeter = minecraft.options.attackIndicator().get() == AttackIndicatorStatus.CROSSHAIR;
		float charge = chargeMeter ? player.getAttackStrengthScale(0.0F) : 1.0F;
		LivingEntity target = minecraft.crosshairPickEntity instanceof LivingEntity living && living.isAlive() ? living : null;
		boolean ready = chargeMeter && target != null && charge >= 1.0F && player.getCurrentItemAttackStrengthDelay() > SLOW_WEAPON && inAttackRange(minecraft, player);

		if (!AshlarConfig.CROSSHAIR_FEEDBACK.on()) {
			return new Feedback(1.0F, 0.0F, charge, 0.0F, ready);
		}

		HitResult hit = minecraft.hitResult;
		boolean reachable = target != null || hit != null && hit.getType() != HitResult.Type.MISS;
		int hurtTime = target == null ? 0 : target.hurtTime;

		if (hurtTime > this.lastHurtTime) {
			this.kick.snap(1.0F);
		}

		this.lastHurtTime = hurtTime;
		return new Feedback(this.reach.towards(reachable ? 1.0F : 0.0F), this.kick.towards(0.0F), charge, drawStrength(player), ready);
	}

	private static boolean inAttackRange(Minecraft minecraft, LocalPlayer player) {
		AttackRange range = player.getActiveItem().get(DataComponents.ATTACK_RANGE);
		return range == null || minecraft.hitResult != null && range.isInRange(player, minecraft.hitResult.getLocation());
	}

	/** How far a bow, crossbow or trident is drawn; 0 when none is in use. */
	private static float drawStrength(LocalPlayer player) {
		if (!player.isUsingItem()) {
			return 0.0F;
		}

		ItemStack stack = player.getUseItem();
		int ticks = player.getTicksUsingItem();

		if (stack.getItem() instanceof BowItem) {
			return BowItem.getPowerForTime(ticks);
		} else if (stack.getItem() instanceof CrossbowItem) {
			return Math.min(1.0F, ticks / (float) Math.max(1, CrossbowItem.getChargeDuration(stack, player)));
		} else if (stack.getItem() instanceof TridentItem) {
			return Math.min(1.0F, ticks / (float) TridentItem.THROW_THRESHOLD_TIME);
		}

		return 0.0F;
	}

	// ------------------------------------------------------------------- drawing

	private void draw(GuiGraphics graphics, Minecraft minecraft, Feedback feedback, float centerX, float centerY) {
		Shape shape = Shape.of(AshlarConfig.CROSSHAIR.get(), feedback, minecraft.getWindow().getGuiScale());
		float x = snap(centerX - shape.thickness / 2.0F);
		float y = snap(centerY - shape.thickness / 2.0F);
		float visible = 0.7F + 0.3F * feedback.reach;

		try (Canvas canvas = Canvas.on(graphics)) {
			// A faint dark rim keeps the crosshair visible on bright and mid-grey backgrounds.
			float rim = Canvas.pixel();
			shape.draw(canvas, x, y, rim, Colors.withAlpha(Colors.BLACK, 0.5F * visible));

			boolean invert = AshlarConfig.CROSSHAIR_COLOR.is(CrosshairColor.ADAPTIVE);
			int color = AshlarConfig.CROSSHAIR_COLOR.is(CrosshairColor.ACCENT) ? Palette.get().accent : Colors.WHITE;
			canvas.invert(invert);
			shape.draw(canvas, x, y, 0.0F, invert ? grey(visible) : Colors.withAlpha(color, visible));

			if (feedback.kick > 0.02F) {
				hitMarks(canvas, x, y, shape.thickness, shape.reachOut() + 2.0F, invert ? grey(feedback.kick) : Colors.withAlpha(color, feedback.kick));
			}

			canvas.invert(false);
			meter(canvas, feedback, snap(centerX - METER_WIDTH / 2.0F), snap(y + shape.thickness + shape.reachOut() + 5.0F));
		}
	}

	/** With inverse blending the strength is given by brightness, not by alpha. */
	private static int grey(float strength) {
		int value = Math.round(255.0F * Math.min(1.0F, strength));
		return 0xFF000000 | value << 16 | value << 8 | value;
	}

	private static void hitMarks(Canvas canvas, float x, float y, float thickness, float distance, int color) {
		for (int i = 0; i < 3; i++) {
			float offset = distance + i;
			canvas.rect(x - offset, y - offset, thickness, thickness, color);
			canvas.rect(x + offset, y - offset, thickness, thickness, color);
			canvas.rect(x - offset, y + offset, thickness, thickness, color);
			canvas.rect(x + offset, y + offset, thickness, thickness, color);
		}
	}

	private static void meter(Canvas canvas, Feedback feedback, float x, float y) {
		float amount = feedback.draw > 0.0F ? feedback.draw : feedback.charge;

		if (amount < 1.0F) {
			canvas.rect(x - 1.0F, y - 1.0F, METER_WIDTH + 2, 4.0F, 0x80101113);
			canvas.rect(x, y, METER_WIDTH, 2.0F, 0x40FFFFFF);
			canvas.rect(x, y, METER_WIDTH * amount, 2.0F, 0xFFF6F5F1);
		} else if (feedback.ready || feedback.draw >= 1.0F) {
			canvas.rect(x - 1.0F, y - 1.0F, METER_WIDTH + 2, 4.0F, 0x80101113);
			canvas.rect(x, y, METER_WIDTH, 2.0F, Palette.get().accent);
		}
	}

	private static float snap(float position) {
		float pixel = Canvas.pixel();
		return Math.round(position / pixel) * pixel;
	}

	/** Geometry of one style, relative to the centre block. */
	private record Shape(CrosshairStyle style, float thickness, float gap, float length) {
		static Shape of(CrosshairStyle style, Feedback feedback, int guiScale) {
			float pixel = 1.0F / guiScale;
			float spread = Math.round((feedback.kick * 2.0F) / pixel) * pixel;
			return new Shape(style, AshlarConfig.CROSSHAIR_THICKNESS.get(), AshlarConfig.CROSSHAIR_GAP.get() + spread, AshlarConfig.CROSSHAIR_SIZE.get());
		}

		/** Distance from the centre block to the outer end of the shape. */
		float reachOut() {
			return switch (this.style) {
				case DOT, VANILLA -> 1.0F;
				case CROSS -> this.length;
				default -> this.gap + this.length;
			};
		}

		void draw(Canvas canvas, float x, float y, float grow, int color) {
			float t = this.thickness;
			float l = this.length;
			float g = this.gap;

			switch (this.style) {
				case CROSS -> {
					rect(canvas, x - l, y, l * 2 + t, t, grow, color);
					// Two pieces, so that inverse blending does not cancel itself out in the middle.
					rect(canvas, x, y - l, t, l - grow, grow, color);
					rect(canvas, x, y + t + grow, t, l - grow, grow, color);
				}
				case GAP -> {
					rect(canvas, x - g - l, y, l, t, grow, color);
					rect(canvas, x + t + g, y, l, t, grow, color);
					rect(canvas, x, y - g - l, t, l, grow, color);
					rect(canvas, x, y + t + g, t, l, grow, color);
				}
				case DOT -> rect(canvas, x - 0.5F * t, y - 0.5F * t, t * 2, t * 2, grow, color);
				case CORNERS -> {
					float outer = g + l;
					corner(canvas, x - outer, y - outer, 1, 1, grow, color);
					corner(canvas, x + t + outer, y - outer, -1, 1, grow, color);
					corner(canvas, x - outer, y + t + outer, 1, -1, grow, color);
					corner(canvas, x + t + outer, y + t + outer, -1, -1, grow, color);
					rect(canvas, x, y, t, t, grow, color);
				}
				case RING -> {
					float r = g + l;
					float side = r * 2 + t - 4 * t;
					rect(canvas, x - r + 2 * t, y - r, side, t, grow, color);
					rect(canvas, x - r + 2 * t, y + r, side, t, grow, color);
					rect(canvas, x - r, y - r + 2 * t, t, side, grow, color);
					rect(canvas, x + r, y - r + 2 * t, t, side, grow, color);
					rect(canvas, x - r + t, y - r + t, t, t, grow, color);
					rect(canvas, x + r - t, y - r + t, t, t, grow, color);
					rect(canvas, x - r + t, y + r - t, t, t, grow, color);
					rect(canvas, x + r - t, y + r - t, t, t, grow, color);
					rect(canvas, x, y, t, t, grow, color);
				}
				case CHEVRON -> {
					for (int i = 0; i <= Math.round(l); i++) {
						rect(canvas, x - i * t, y + i * t, t, t, grow, color);

						if (i > 0) {
							rect(canvas, x + i * t, y + i * t, t, t, grow, color);
						}
					}
				}
				case VANILLA -> {
				}
			}
		}

		private void corner(Canvas canvas, float x, float y, int dx, int dy, float grow, int color) {
			float t = this.thickness;
			float l = Math.max(t, this.length);
			float left = dx > 0 ? x : x - l;
			float top = dy > 0 ? y : y - t;
			rect(canvas, left, top, l, t, grow, color);
			float side = l - t;

			if (side > 0.0F) {
				rect(canvas, dx > 0 ? x : x - t, dy > 0 ? y + t : y - l, t, side, grow, color);
			}
		}

		private static void rect(Canvas canvas, float x, float y, float width, float height, float grow, int color) {
			canvas.rect(x - grow, y - grow, width + grow * 2, height + grow * 2, color);
		}
	}

	/** Whether vanilla would show a crosshair, apart from the cases it checks itself. */
	static @Nullable CrosshairStyle activeStyle() {
		CrosshairStyle style = AshlarConfig.CROSSHAIR.get();
		return style == CrosshairStyle.VANILLA ? null : style;
	}
}
