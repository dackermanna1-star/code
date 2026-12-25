package net.alicemod.dialogue;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** An answer on a button right now. Without a target, its label is treated as if it had been typed. */
public record Offer(int id, String label, @Nullable String target, List<Effect> effects) {
}
