package dev.arcadecraft.network;

import io.netty.handler.codec.DecoderException;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.ints.IntList;
import net.minecraft.network.FriendlyByteBuf;

/** Run-length encoding for input frames: held buttons repeat for many frames, so runs are long. */
final class FrameCodec {
	private FrameCodec() {
	}

	static void write(FriendlyByteBuf buffer, IntList frames) {
		buffer.writeVarInt(frames.size());
		for (int i = 0; i < frames.size(); ) {
			int value = frames.getInt(i);
			int run = 1;
			while (i + run < frames.size() && frames.getInt(i + run) == value) {
				run++;
			}
			buffer.writeVarInt(run);
			buffer.writeInt(value);
			i += run;
		}
	}

	static IntList read(FriendlyByteBuf buffer, int limit) {
		int size = buffer.readVarInt();
		if (size < 0 || size > limit) {
			throw new DecoderException("Too many input frames: " + size);
		}
		IntArrayList frames = new IntArrayList(size);
		while (frames.size() < size) {
			int run = buffer.readVarInt();
			int value = buffer.readInt();
			if (run <= 0 || run > size - frames.size()) {
				throw new DecoderException("Bad input run: " + run);
			}
			for (int i = 0; i < run; i++) {
				frames.add(value);
			}
		}
		return frames;
	}
}
