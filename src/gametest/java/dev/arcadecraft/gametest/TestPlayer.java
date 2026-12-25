package dev.arcadecraft.gametest;

import com.mojang.authlib.GameProfile;
import io.netty.channel.ChannelFutureListener;
import io.netty.channel.embedded.EmbeddedChannel;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.CommonListenerCookie;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Nobody receives what the server sends here, so packets are dropped instead of piling up. */
final class SilentConnection extends Connection {
	SilentConnection() {
		super(PacketFlow.SERVERBOUND);
	}

	@Override
	public void send(Packet<?> packet, @Nullable ChannelFutureListener listener, boolean flush) {
	}
}

/** A connected survival player without a client behind it. */
final class TestPlayer extends ServerPlayer implements AutoCloseable {
	private TestPlayer(ServerLevel level, CommonListenerCookie cookie) {
		super(level.getServer(), level, cookie.gameProfile(), cookie.clientInformation());
	}

	static TestPlayer join(ServerLevel level, String name, BlockPos pos) {
		CommonListenerCookie cookie = CommonListenerCookie.createInitial(new GameProfile(UUID.randomUUID(), name), false);
		TestPlayer player = new TestPlayer(level, cookie);
		SilentConnection connection = new SilentConnection();
		new EmbeddedChannel(connection);
		level.getServer().getPlayerList().placeNewPlayer(connection, player, cookie);
		player.setGameMode(GameType.SURVIVAL);
		player.stand(pos);
		return player;
	}

	void stand(BlockPos pos) {
		Vec3 feet = Vec3.atBottomCenterOf(pos);
		teleportTo(feet.x, feet.y, feet.z);
		// Machines face the player who places them.
		setYRot(180);
		setXRot(0);
	}

	/** Uses a block item on top of the block at the given position; the held item is put back afterwards. */
	InteractionResult place(Block block, BlockPos ground) {
		return place(this, block, ground);
	}

	static InteractionResult place(ServerPlayer player, Block block, BlockPos ground) {
		ItemStack held = player.getMainHandItem();
		player.setItemInHand(InteractionHand.MAIN_HAND, new ItemStack(block));
		InteractionResult result = player.getMainHandItem().useOn(new UseOnContext(player, InteractionHand.MAIN_HAND, hit(ground)));
		player.setItemInHand(InteractionHand.MAIN_HAND, held);
		return result;
	}

	/** Right-clicks a block with whatever is in the main hand. */
	void use(BlockPos pos, boolean sneaking) {
		setShiftKeyDown(sneaking);
		gameMode.useItemOn(this, level(), getMainHandItem(), InteractionHand.MAIN_HAND, hit(pos));
		setShiftKeyDown(false);
	}

	int count(Item item) {
		return getInventory().countItem(item);
	}

	private static BlockHitResult hit(BlockPos pos) {
		return new BlockHitResult(Vec3.atCenterOf(pos).add(0, 0.5, 0), Direction.UP, pos, false);
	}

	@Override
	public void close() {
		level().getServer().getPlayerList().remove(this);
	}
}
