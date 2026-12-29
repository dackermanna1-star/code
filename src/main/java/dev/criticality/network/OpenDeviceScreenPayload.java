package dev.criticality.network;

import dev.criticality.Criticality;
import dev.criticality.block.DeviceSettings;
import io.netty.buffer.ByteBuf;
import net.minecraft.core.BlockPos;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Opens the control panel of a placed device. */
public record OpenDeviceScreenPayload(BlockPos pos, DeviceSettings settings, boolean editable) implements CustomPacketPayload {
	public static final Type<OpenDeviceScreenPayload> TYPE = new Type<>(Criticality.id("open_device"));
	public static final StreamCodec<ByteBuf, OpenDeviceScreenPayload> CODEC = StreamCodec.composite(
			BlockPos.STREAM_CODEC, OpenDeviceScreenPayload::pos,
			DeviceSettings.STREAM_CODEC, OpenDeviceScreenPayload::settings,
			ByteBufCodecs.BOOL, OpenDeviceScreenPayload::editable,
			OpenDeviceScreenPayload::new);

	@Override
	public Type<OpenDeviceScreenPayload> type() {
		return TYPE;
	}
}
