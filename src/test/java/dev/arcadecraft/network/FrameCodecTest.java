package dev.arcadecraft.network;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.arcadecraft.sim.SimInput;
import io.netty.buffer.Unpooled;
import io.netty.handler.codec.DecoderException;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import java.util.Random;
import net.minecraft.network.FriendlyByteBuf;
import org.junit.jupiter.api.Test;

class FrameCodecTest {
	private final FriendlyByteBuf buffer = new FriendlyByteBuf(Unpooled.buffer());

	@Test
	void roundTripKeepsEveryFrame() {
		Random random = new Random(1);
		IntArrayList frames = new IntArrayList();
		while (frames.size() < 2000) {
			int input = SimInput.pack(random.nextInt(64), random.nextFloat(), random.nextFloat());
			for (int run = random.nextInt(9); run >= 0; run--) {
				frames.add(input);
			}
		}
		FrameCodec.write(buffer, frames);
		assertEquals(frames, FrameCodec.read(buffer, frames.size()));
		assertEquals(0, buffer.readableBytes());
	}

	@Test
	void heldButtonsCompress() {
		IntArrayList frames = new IntArrayList();
		for (int i = 0; i < 1200; i++) {
			frames.add(SimInput.LEFT);
		}
		FrameCodec.write(buffer, frames);
		assertTrue(buffer.readableBytes() < 12);
	}

	@Test
	void oversizedOrBrokenBatchesAreRejected() {
		buffer.writeVarInt(1000);
		assertThrows(DecoderException.class, () -> FrameCodec.read(buffer, 240));
		buffer.clear();
		buffer.writeVarInt(4);
		buffer.writeVarInt(500);
		buffer.writeInt(0);
		assertThrows(DecoderException.class, () -> FrameCodec.read(buffer, 240));
	}
}
