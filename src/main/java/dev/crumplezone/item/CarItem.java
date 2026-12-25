package dev.crumplezone.item;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.vehicle.VehicleCatalog;
import dev.crumplezone.vehicle.VehicleSpec;
import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.CarTool;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.DyedItemColor;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import java.util.function.Consumer;

/** A car in a box. Dye it in a crafting grid to change the paint. */
public class CarItem extends Item implements CarTool {
	private final String model;

	public CarItem(String model, Properties p) {
		super(p);
		this.model = model;
	}

	public static ItemStack stack(String model, int color) {
		Item item = CrumpleZone.CARS.get(model);
		if (item == null) {
			return ItemStack.EMPTY;
		}
		ItemStack s = new ItemStack(item);
		if (color > 0 && color != VehicleCatalog.get(model).spec().defaultColor) {
			s.set(DataComponents.DYED_COLOR, new DyedItemColor(color));
		}
		return s;
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		ItemStack stack = player.getItemInHand(hand);
		BlockHitResult hit = getPlayerPOVHitResult(level, player, ClipContext.Fluid.NONE);
		if (hit.getType() != HitResult.Type.BLOCK) {
			return InteractionResult.PASS;
		}
		if (level.isClientSide()) {
			return InteractionResult.SUCCESS;
		}
		VehicleSpec s = VehicleCatalog.get(model).spec();
		Vec3 at = hit.getLocation();
		// Keep the bumper out of the player's knees.
		Vec3 look = Vec3.directionFromRotation(0, player.getYRot());
		double y = Math.floor(at.y + 0.001) == Math.floor(at.y) ? at.y : Math.ceil(at.y - 0.001);
		Vec3 centre = null;
		for (double ahead = s.zFront + 0.6; ahead >= 0 && centre == null; ahead -= 0.5) {
			for (double up = 0.05; up < 1.6 && centre == null; up += 0.5) {
				Vec3 c = new Vec3(at.x + look.x * ahead * 0.6, y + up, at.z + look.z * ahead * 0.6);
				if (fits(level, s, c, player.getYRot())) {
					centre = c;
				}
			}
		}
		if (centre == null) {
			player.displayClientMessage(Component.translatable("message.crumplezone.no_room").withStyle(ChatFormatting.RED), true);
			return InteractionResult.FAIL;
		}
		DyedItemColor dye = stack.get(DataComponents.DYED_COLOR);
		CarEntity car = CarEntity.create(level, model, dye == null ? -1 : dye.rgb(), centre.x, centre.y, centre.z, player.getYRot());
		if (stack.has(DataComponents.CUSTOM_NAME)) {
			car.setCustomName(stack.getHoverName());
		}
		level.addFreshEntity(car);
		stack.consume(1, player);
		return InteractionResult.SUCCESS_SERVER;
	}

	private static boolean fits(Level level, VehicleSpec s, Vec3 c, float yaw) {
		double a = Math.toRadians(yaw);
		double fx = -Math.sin(a);
		double fz = Math.cos(a);
		for (double z = s.zRear; z <= s.zFront + 0.01; z += (s.zFront - s.zRear) / 6) {
			for (double x = -s.halfWidth; x <= s.halfWidth + 0.01; x += s.halfWidth) {
				for (double y = 0.6; y < s.roofMid; y += 0.6) {
					BlockPos p = BlockPos.containing(c.x + fx * z + fz * x, c.y + y, c.z + fz * z - fx * x);
					if (!level.getBlockState(p).getCollisionShape(level, p).isEmpty()) {
						return false;
					}
				}
			}
		}
		return true;
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext c, TooltipDisplay d, Consumer<Component> out, TooltipFlag f) {
		VehicleSpec s = VehicleCatalog.get(model).spec();
		out.accept(Component.translatable("item.crumplezone.car.layout." + model).withStyle(ChatFormatting.GRAY));
		double best = 0;
		for (double r = s.idleRpm; r <= s.redline; r += 100) {
			best = Math.max(best, s.torque.at(r) * r / 7127);
		}
		out.accept(Component.translatable("item.crumplezone.car.stats", Math.round(best / 5) * 5, Math.round(s.mass), s.drive.name(), s.seats.length).withStyle(ChatFormatting.DARK_GRAY));
	}
}
