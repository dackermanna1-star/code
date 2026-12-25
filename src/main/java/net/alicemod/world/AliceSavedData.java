package net.alicemod.world;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import net.alicemod.entity.CompanionMode;
import net.alicemod.memory.PlayerMemory;
import net.minecraft.core.GlobalPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.datafix.DataFixTypes;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;
import org.jspecify.annotations.Nullable;

/**
 * Alice's mind, stored once per world. The entity is only her body: if its chunk is unloaded or it
 * has to be recreated next to the player, nothing about who she is gets lost.
 */
public final class AliceSavedData extends SavedData {
	private static final SavedDataType<AliceSavedData> TYPE = new SavedDataType<>(
		"alice", AliceSavedData::new, CompoundTag.CODEC.xmap(AliceSavedData::load, AliceSavedData::save), DataFixTypes.SAVED_DATA_COMMAND_STORAGE
	);

	private final Map<UUID, PlayerMemory> players = new HashMap<>();
	/** Increases whenever a new body is made. Bodies with an older number remove themselves. */
	private int generation;
	private @Nullable UUID companion;
	private CompanionMode mode = CompanionMode.FOLLOW;
	private @Nullable GlobalPos position;
	private float valence = 0.25f;
	private float arousal;
	private long lastGiftDay = -10;

	public static AliceSavedData get(MinecraftServer server) {
		return server.overworld().getDataStorage().computeIfAbsent(TYPE);
	}

	public PlayerMemory player(UUID id) {
		return this.players.computeIfAbsent(id, k -> new PlayerMemory(this::setDirty));
	}

	public Map<UUID, PlayerMemory> players() {
		return this.players;
	}

	public int generation() {
		return this.generation;
	}

	public int nextGeneration() {
		this.setDirty();
		return ++this.generation;
	}

	/** The player she travels with. */
	public @Nullable UUID companion() {
		return this.companion;
	}

	public void setCompanion(@Nullable UUID companion) {
		this.companion = companion;
		this.setDirty();
	}

	public CompanionMode mode() {
		return this.mode;
	}

	public void setMode(CompanionMode mode) {
		this.mode = mode;
		this.setDirty();
	}

	/** Where her body was last seen. */
	public @Nullable GlobalPos position() {
		return this.position;
	}

	public void setPosition(GlobalPos position) {
		if (!position.equals(this.position)) {
			this.position = position;
			this.setDirty();
		}
	}

	public float valence() {
		return this.valence;
	}

	public float arousal() {
		return this.arousal;
	}

	public void setMood(float valence, float arousal) {
		this.valence = valence;
		this.arousal = arousal;
		this.setDirty();
	}

	public long lastGiftDay() {
		return this.lastGiftDay;
	}

	public void setLastGiftDay(long day) {
		this.lastGiftDay = day;
		this.setDirty();
	}

	private CompoundTag save() {
		CompoundTag tag = new CompoundTag();
		tag.putInt("version", 1);
		tag.putInt("generation", this.generation);
		if (this.companion != null) {
			tag.store("companion", UUIDUtil.CODEC, this.companion);
		}
		tag.putString("mode", this.mode.name());
		if (this.position != null) {
			tag.store("position", GlobalPos.CODEC, this.position);
		}
		tag.putFloat("valence", this.valence);
		tag.putFloat("arousal", this.arousal);
		tag.putLong("last_gift", this.lastGiftDay);
		CompoundTag playerTag = new CompoundTag();
		this.players.forEach((id, memory) -> playerTag.put(id.toString(), memory.save()));
		tag.put("players", playerTag);
		return tag;
	}

	private static AliceSavedData load(CompoundTag tag) {
		AliceSavedData data = new AliceSavedData();
		data.generation = tag.getIntOr("generation", 0);
		data.companion = tag.read("companion", UUIDUtil.CODEC).orElse(null);
		data.mode = CompanionMode.byName(tag.getStringOr("mode", ""));
		data.position = tag.read("position", GlobalPos.CODEC).orElse(null);
		data.valence = tag.getFloatOr("valence", 0.25f);
		data.arousal = tag.getFloatOr("arousal", 0.0f);
		data.lastGiftDay = tag.getLongOr("last_gift", -10);
		CompoundTag players = tag.getCompoundOrEmpty("players");
		for (String key : players.keySet()) {
			try {
				data.players.put(UUID.fromString(key), PlayerMemory.load(players.getCompoundOrEmpty(key), data::setDirty));
			} catch (IllegalArgumentException ignored) {
				// Not a player id; nothing to restore.
			}
		}
		return data;
	}
}
