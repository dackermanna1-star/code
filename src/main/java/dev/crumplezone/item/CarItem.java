package dev.crumplezone.item;

import java.util.function.Consumer;

import dev.crumplezone.car.CarSpec;
import dev.crumplezone.entity.CarEntity;
import dev.crumplezone.registry.ModEntities;
import net.minecraft.ChatFormatting;
import net.minecraft.core.Direction;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.DyedItemColor;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** A car, neatly folded. Using it on the ground sets the car down facing the way the player looks. */
public final class CarItem extends Item {
	public final CarSpec spec;

	public CarItem(CarSpec spec, Properties properties) {
		super(properties);
		this.spec = spec;
	}

	@Override
	public InteractionResult useOn(UseOnContext context) {
		if (context.getClickedFace() != Direction.UP) {
			return InteractionResult.PASS;
		}

		Level level = context.getLevel();
		Player player = context.getPlayer();
		Vec3 at = context.getClickLocation();
		float yaw = context.getRotation();

		// Leave room between the player's knees and the bumper.
		if (player != null) {
			double r = Math.toRadians(yaw);
			double ahead = 3.2 - Math.hypot(at.x - player.getX(), at.z - player.getZ());

			if (ahead > 0) {
				at = at.add(-Math.sin(r) * ahead, 0, Math.cos(r) * ahead);
			}
		}

		if (!this.fits(level, at, yaw)) {
			if (player != null) {
				player.displayClientMessage(Component.translatable("crumplezone.no_room").withStyle(ChatFormatting.RED), true);
			}

			return InteractionResult.FAIL;
		}

		if (level instanceof ServerLevel server) {
			ItemStack stack = context.getItemInHand();
			CarEntity car = spawn(server, this.spec, at, yaw);

			if (car == null) {
				return InteractionResult.FAIL;
			}

			DyedItemColor colour = stack.get(DataComponents.DYED_COLOR);

			if (colour != null) {
				car.setPaint(colour.rgb());
			}

			if (stack.has(DataComponents.CUSTOM_NAME)) {
				car.setCustomName(stack.get(DataComponents.CUSTOM_NAME));
			}

			stack.consume(1, player);
		}

		return InteractionResult.SUCCESS;
	}

	public static CarEntity spawn(ServerLevel level, CarSpec spec, Vec3 at, float yaw) {
		CarEntity car = ModEntities.of(spec).create(level, EntitySpawnReason.SPAWN_ITEM_USE);

		if (car == null) {
			return null;
		}

		car.snapTo(at.x, at.y, at.z, yaw, 0);
		level.addFreshEntity(car);
		return car;
	}

	/** Whether the body would be clear of blocks. */
	private boolean fits(Level level, Vec3 at, float yaw) {
		double r = Math.toRadians(yaw);
		double w = this.spec.width / 2 - 0.1;

		for (double z = this.spec.back() + 0.3; z < this.spec.front(); z += 0.8) {
			for (double x = -w; x <= w + 0.01; x += w) {
				Vec3 p = at.add(x * Math.cos(r) - z * Math.sin(r), 0, x * Math.sin(r) + z * Math.cos(r));

				if (!level.noBlockCollision(null, new AABB(p.x - 0.1, p.y + 0.45, p.z - 0.1, p.x + 0.1, p.y + 1.3, p.z + 0.1))) {
					return false;
				}
			}
		}

		return true;
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		lines.accept(Component.translatable(this.getDescriptionId() + ".tooltip").withStyle(ChatFormatting.GRAY));
	}
}
