package dev.criticality.network;

import dev.criticality.Criticality;
import dev.criticality.block.DeviceSettings;
import io.netty.buffer.ByteBuf;
import net.minecraft.core.BlockPos;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Client request to change, and optionally arm, a placed device. Never trusted: see {@link Networking}. */
public record ConfigureDevicePayload(BlockPos pos, DeviceSettings settings, boolean arm) implements CustomPacketPayload {
	public static final Type<ConfigureDevicePayload> TYPE = new Type<>(Criticality.id("configure_device"));
	public static final StreamCodec<ByteBuf, ConfigureDevicePayload> CODEC = StreamCodec.composite(
			BlockPos.STREAM_CODEC, ConfigureDevicePayload::pos,
			DeviceSettings.STREAM_CODEC, ConfigureDevicePayload::settings,
			ByteBufCodecs.BOOL, ConfigureDevicePayload::arm,
			ConfigureDevicePayload::new);

	@Override
	public Type<ConfigureDevicePayload> type() {
		return TYPE;
	}
}
