package net.alicemod.brain;

import net.alicemod.character.Emotion;
import net.alicemod.entity.AliceEntity;
import net.alicemod.network.SpeechPayload;
import net.alicemod.speech.SpeechScript;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.level.ServerPlayer;
import org.jspecify.annotations.Nullable;

/** Her voice, in writing: knows whether she is talking and tells the players in earshot what she says. */
public final class SpeechController {
	private static final double EARSHOT = 24.0;

	private final AliceEntity body;
	private int talkingUntil;
	private int lastSpoke = -10000;
	private String lastText = "";

	public SpeechController(AliceEntity body) {
		this.body = body;
	}

	/**
	 * Says a line. {@code inConversation} is the player who sees it in the dialogue window instead of as a
	 * caption, or null when she is just talking; {@code invited} the one who may want to answer.
	 */
	public void say(SpeechScript script, EmotionEngine emotions, @Nullable ServerPlayer inConversation, @Nullable ServerPlayer invited) {
		int duration = script.durationTicks();
		this.talkingUntil = this.body.tickCount + duration;
		this.lastSpoke = this.talkingUntil;
		this.lastText = script.text();
		Emotion last = script.lastEmotion(Emotion.NEUTRAL);
		if (last != Emotion.NEUTRAL) {
			// What she said keeps showing on her face for a moment after the words.
			emotions.feel(last, 0.8f, duration + 70, 1);
		}
		for (ServerPlayer player : PlayerLookup.tracking(this.body)) {
			if (player != inConversation && player.distanceToSqr(this.body) < EARSHOT * EARSHOT && ServerPlayNetworking.canSend(player, SpeechPayload.TYPE)) {
				ServerPlayNetworking.send(player, new SpeechPayload(this.body.getId(), script, player == invited));
			}
		}
	}

	public boolean isTalking() {
		return this.body.tickCount < this.talkingUntil;
	}

	/** Ticks since she last finished a sentence. */
	public int silence() {
		return this.body.tickCount - this.lastSpoke;
	}

	public String lastText() {
		return this.lastText;
	}

	public void hush() {
		this.talkingUntil = this.body.tickCount;
	}
}
