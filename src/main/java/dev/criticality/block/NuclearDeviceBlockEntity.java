package dev.criticality.block;

import dev.criticality.registry.ModBlocks;
import dev.criticality.registry.ModRegistries;
import net.minecraft.core.BlockPos;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/** Stores the {@link DeviceSettings} of a placed device. Does not tick. */
public final class NuclearDeviceBlockEntity extends BlockEntity {
	private DeviceSettings settings;

	public NuclearDeviceBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlocks.DEVICE_BLOCK_ENTITY, pos, state);
		settings = defaults(state);
	}

	private static DeviceSettings defaults(BlockState state) {
		return DeviceSettings.of(state.getBlock() instanceof NuclearDeviceBlock block ? block.defaultProfile() : ModRegistries.LITTLE_BOY);
	}

	public DeviceSettings settings() {
		return settings;
	}

	public void setSettings(DeviceSettings value) {
		settings = value;
		setChanged();
		if (level != null && !level.isClientSide()) {
			level.sendBlockUpdated(worldPosition, getBlockState(), getBlockState(), 2);
		}
	}

	@Override
	protected void saveAdditional(ValueOutput output) {
		super.saveAdditional(output);
		output.store("profile", ResourceKey.codec(ModRegistries.DEVICE), settings.profile());
		output.putFloat("scale", settings.scale());
		output.putInt("fuse", settings.fuseTicks());
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		DeviceSettings fallback = defaults(getBlockState());
		settings = new DeviceSettings(
				input.read("profile", ResourceKey.codec(ModRegistries.DEVICE)).orElse(fallback.profile()),
				input.getFloatOr("scale", fallback.scale()),
				input.getIntOr("fuse", fallback.fuseTicks()));
	}

	@Override
	public CompoundTag getUpdateTag(HolderLookup.Provider registries) {
		return saveCustomOnly(registries);
	}

	@Override
	public Packet<ClientGamePacketListener> getUpdatePacket() {
		return ClientboundBlockEntityDataPacket.create(this);
	}
}
