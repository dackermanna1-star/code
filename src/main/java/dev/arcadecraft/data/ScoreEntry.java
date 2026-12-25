package dev.arcadecraft.data;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import io.netty.buffer.ByteBuf;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;

/** One leaderboard line: a player's personal best on a board. */
public record ScoreEntry(UUID player, String name, int score) {
	public static final Codec<ScoreEntry> CODEC = RecordCodecBuilder.create(instance -> instance.group(
			UUIDUtil.CODEC.fieldOf("player").forGetter(ScoreEntry::player),
			Codec.STRING.fieldOf("name").forGetter(ScoreEntry::name),
			Codec.INT.fieldOf("score").forGetter(ScoreEntry::score)).apply(instance, ScoreEntry::new));
	public static final StreamCodec<ByteBuf, ScoreEntry> STREAM_CODEC = StreamCodec.composite(
			UUIDUtil.STREAM_CODEC, ScoreEntry::player,
			ByteBufCodecs.STRING_UTF8, ScoreEntry::name,
			ByteBufCodecs.VAR_INT, ScoreEntry::score,
			ScoreEntry::new);
	public static final StreamCodec<ByteBuf, List<ScoreEntry>> LIST_CODEC = STREAM_CODEC.apply(ByteBufCodecs.list());
}
