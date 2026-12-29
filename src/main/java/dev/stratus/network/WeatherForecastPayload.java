package dev.stratus.network;

import dev.stratus.Stratus;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * Server to client weather forecast.
 *
 * @param ticksToRainChange    ticks until rain starts (when clear) or stops (when raining); {@link #UNKNOWN} if the
 *                             weather cycle is frozen
 * @param ticksToThunderChange the same for thunder
 */
public record WeatherForecastPayload(int ticksToRainChange, int ticksToThunderChange) implements CustomPacketPayload {
	public static final int UNKNOWN = -1;

	public static final Type<WeatherForecastPayload> TYPE = new Type<>(Stratus.id("forecast"));

	public static final StreamCodec<ByteBuf, WeatherForecastPayload> CODEC = StreamCodec.composite(
			ByteBufCodecs.VAR_INT, WeatherForecastPayload::ticksToRainChange,
			ByteBufCodecs.VAR_INT, WeatherForecastPayload::ticksToThunderChange,
			WeatherForecastPayload::new
	);

	@Override
	public Type<WeatherForecastPayload> type() {
		return TYPE;
	}
}
