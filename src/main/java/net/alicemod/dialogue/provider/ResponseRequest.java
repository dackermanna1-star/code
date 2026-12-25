package net.alicemod.dialogue.provider;

import java.util.List;
import java.util.Map;
import net.alicemod.character.Emotion;
import net.alicemod.memory.RelationshipLevel;

/**
 * Everything a provider needs to answer in character. An immutable snapshot, safe to use from any
 * thread.
 *
 * @param text what the player typed
 * @param facts the situation by name, see the "Facts" section of the README
 * @param transcript the conversation so far, oldest first, as "Player: ..." and "Alice: ..."
 * @param memories shared memories in plain words, most important first
 * @param statements things the player told her in earlier conversations
 */
public record ResponseRequest(
	String text, String playerName, RelationshipLevel relationship, Emotion emotion, Map<String, String> facts, List<String> transcript, List<String> memories, List<String> statements
) {
}
