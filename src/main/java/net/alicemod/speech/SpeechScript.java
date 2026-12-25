package net.alicemod.speech;

import java.util.ArrayList;
import java.util.List;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import org.jspecify.annotations.Nullable;

/**
 * A spoken line with its performance attached: at which character the face changes, a gesture
 * starts, or she takes a beat. Written inline by dialogue authors, for example
 * {@code "[thinking][*think]Hm. [happy]I like it here."}
 */
public record SpeechScript(String text, List<Cue> cues) {
	private static final int MAX_LENGTH = 1024;

	public static final StreamCodec<FriendlyByteBuf, SpeechScript> STREAM_CODEC = StreamCodec.ofMember(SpeechScript::write, SpeechScript::read);

	public enum CueType {
		EMOTION, GESTURE, PAUSE;

		private static final CueType[] VALUES = values();
	}

	/** {@code value} is an emotion or gesture ordinal, or a pause in tenths of a second. */
	public record Cue(int index, CueType type, int value) {
	}

	public static SpeechScript parse(String markup) {
		StringBuilder text = new StringBuilder(markup.length());
		List<Cue> cues = new ArrayList<>();
		int i = 0;
		while (i < markup.length()) {
			char c = markup.charAt(i);
			if (c == '[') {
				int end = markup.indexOf(']', i);
				if (end > 0) {
					Cue cue = parseCue(markup.substring(i + 1, end), text.length());
					if (cue != null) {
						cues.add(cue);
						i = end + 1;
						continue;
					}
				}
			}
			// Collapse the double space that a mid-sentence tag would leave behind.
			if (c != ' ' || text.length() > 0 && text.charAt(text.length() - 1) != ' ') {
				text.append(c);
			}
			i++;
		}
		return new SpeechScript(text.toString().stripTrailing(), List.copyOf(cues));
	}

	/** Returns null when the tag is not recognised, in which case it stays in the text. */
	public static @Nullable Cue parseCue(String tag, int index) {
		if (tag.startsWith("*")) {
			Gesture gesture = Gesture.byName(tag.substring(1));
			return gesture == null ? null : new Cue(index, CueType.GESTURE, gesture.ordinal());
		}
		if (!tag.isEmpty() && tag.chars().allMatch(ch -> ch == '.')) {
			return new Cue(index, CueType.PAUSE, tag.length() * 4);
		}
		Emotion emotion = Emotion.byName(tag);
		return emotion == null ? null : new Cue(index, CueType.EMOTION, emotion.ordinal());
	}

	public Emotion firstEmotion(Emotion fallback) {
		for (Cue cue : this.cues) {
			if (cue.type == CueType.EMOTION) {
				return Emotion.byIndex(cue.value);
			}
		}
		return fallback;
	}

	public Emotion lastEmotion(Emotion fallback) {
		Emotion result = fallback;
		for (Cue cue : this.cues) {
			if (cue.type == CueType.EMOTION) {
				result = Emotion.byIndex(cue.value);
			}
		}
		return result;
	}

	/** How long the line takes to say, in ticks. */
	public int durationTicks() {
		return Math.max(20, Math.round(new SpeechTimeline(this).duration() * 20.0f));
	}

	private void write(FriendlyByteBuf buf) {
		buf.writeUtf(this.text, MAX_LENGTH);
		buf.writeVarInt(this.cues.size());
		for (Cue cue : this.cues) {
			buf.writeVarInt(cue.index);
			buf.writeByte(cue.type.ordinal());
			buf.writeByte(cue.value);
		}
	}

	private static SpeechScript read(FriendlyByteBuf buf) {
		String text = buf.readUtf(MAX_LENGTH);
		int count = Math.min(buf.readVarInt(), 64);
		List<Cue> cues = new ArrayList<>(count);
		for (int i = 0; i < count; i++) {
			cues.add(new Cue(buf.readVarInt(), CueType.VALUES[Math.clamp(buf.readByte(), 0, CueType.VALUES.length - 1)], buf.readByte()));
		}
		return new SpeechScript(text, List.copyOf(cues));
	}
}
