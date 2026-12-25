package net.alicemod.network;

import net.alicemod.AliceMod;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/**
 * Everything the player can do in a conversation.
 *
 * @param sequence the turn this refers to
 * @param option index of the chosen answer, for {@link Action#CHOOSE}
 * @param text what was typed, for {@link Action#SAY}
 */
public record DialogueActionPayload(Action action, int sequence, int option, String text) implements CustomPacketPayload {
	public static final int MAX_TEXT = 200;
	public static final Type<DialogueActionPayload> TYPE = new Type<>(AliceMod.id("dialogue_action"));
	public static final StreamCodec<FriendlyByteBuf, DialogueActionPayload> CODEC = CustomPacketPayload.codec(DialogueActionPayload::write, DialogueActionPayload::read);

	public enum Action {
		/** Start talking, or call her over if she is further away. */
		TALK, CHOOSE, SAY, CHANGE_TOPIC, END;

		private static final Action[] VALUES = values();
	}

	private void write(FriendlyByteBuf buf) {
		buf.writeByte(this.action.ordinal());
		buf.writeVarInt(this.sequence);
		buf.writeVarInt(this.option);
		buf.writeUtf(this.text, MAX_TEXT);
	}

	private static DialogueActionPayload read(FriendlyByteBuf buf) {
		return new DialogueActionPayload(Action.VALUES[Math.clamp(buf.readByte(), 0, Action.VALUES.length - 1)], buf.readVarInt(), buf.readVarInt(), buf.readUtf(MAX_TEXT));
	}

	@Override
	public Type<DialogueActionPayload> type() {
		return TYPE;
	}
}
