package com.casinocraft.ledger;

import com.casinocraft.CasinoCraft;
import com.casinocraft.currency.Dispenser;
import com.casinocraft.currency.Money;
import com.casinocraft.currency.Winnings;
import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;

/** World-wide bookkeeping: player records and the progressive jackpots. Stored with the overworld. */
public final class CasinoLedger extends SavedData {
	private static final Codec<CasinoLedger> CODEC = RecordCodecBuilder.create(instance -> instance.group(
		Codec.unboundedMap(UUIDUtil.STRING_CODEC, PlayerRecord.CODEC).optionalFieldOf("players", Map.of()).forGetter(ledger -> ledger.players),
		Codec.DOUBLE.optionalFieldOf("slot_jackpot").forGetter(ledger -> Optional.of(ledger.pools[Jackpot.SLOTS.ordinal()])),
		Codec.DOUBLE.optionalFieldOf("pusher_jackpot").forGetter(ledger -> Optional.of(ledger.pools[Jackpot.COIN_PUSHER.ordinal()]))
	).apply(instance, (players, slots, pusher) -> {
		CasinoLedger ledger = new CasinoLedger();
		ledger.players.putAll(players);
		slots.ifPresent(value -> ledger.pools[Jackpot.SLOTS.ordinal()] = value);
		pusher.ifPresent(value -> ledger.pools[Jackpot.COIN_PUSHER.ordinal()] = value);
		return ledger;
	}));
	// Fabric API accepts a missing data fixer type for modded saved data.
	public static final SavedDataType<CasinoLedger> TYPE = new SavedDataType<>(CasinoCraft.MOD_ID, CasinoLedger::new, CODEC, null);

	private final Map<UUID, PlayerRecord> players = new HashMap<>();
	/** Fractions of a coin are kept so that small bets contribute as well. */
	private final double[] pools = new double[Jackpot.values().length];

	public CasinoLedger() {
		for (Jackpot jackpot : Jackpot.values()) {
			this.pools[jackpot.ordinal()] = jackpot.seed();
		}
	}

	public static CasinoLedger get(MinecraftServer server) {
		return server.overworld().getDataStorage().computeIfAbsent(TYPE);
	}

	public PlayerRecord record(UUID player) {
		return this.players.getOrDefault(player, PlayerRecord.EMPTY);
	}

	private void store(UUID player, PlayerRecord record) {
		this.players.put(player, record);
		this.setDirty();
	}

	public void recordWager(UUID player, long amount) {
		this.store(player, this.record(player).withWager(amount));
	}

	/** Reverses {@link #recordWager} for a bet that was taken back before it was played. */
	public void refundWager(UUID player, long amount) {
		this.store(player, this.record(player).withWager(-amount));
	}

	public void recordWin(UUID player, long amount, boolean jackpot) {
		this.store(player, this.record(player).withWin(amount, jackpot));
	}

	public long jackpot(Jackpot jackpot) {
		return (long) this.pools[jackpot.ordinal()];
	}

	public void setJackpot(Jackpot jackpot, long amount) {
		this.pools[jackpot.ordinal()] = amount;
		this.setDirty();
	}

	/** Adds the configured share of a bet to a jackpot. */
	public void contribute(Jackpot jackpot, long bet) {
		this.pools[jackpot.ordinal()] += bet * jackpot.contribution();
		this.setDirty();
	}

	/**
	 * Pays out a jackpot.
	 *
	 * @param share fraction of the pool that was won, between 0 and 1
	 * @return coins won; the rest stays in the pool, which never drops below its seed
	 */
	public long claimJackpot(Jackpot jackpot, double share) {
		double pool = this.pools[jackpot.ordinal()];
		long amount = (long) (pool * Math.clamp(share, 0, 1));
		this.pools[jackpot.ordinal()] = Math.max(pool - amount, jackpot.seed());
		this.setDirty();
		return amount;
	}

	/** Pays a player back right away, or keeps the winnings for them until they are online again. */
	public void refund(MinecraftServer server, UUID player, Winnings winnings) {
		if (winnings.isEmpty()) {
			return;
		}
		PlayerRecord record = this.record(player);
		this.store(player, record.withPending(record.pending().plus(winnings)));
		ServerPlayer online = server.getPlayerList().getPlayer(player);
		if (online != null) {
			this.payPending(online);
		}
	}

	/** Hands over everything {@link #refund} set aside for the player. */
	public void payPending(ServerPlayer player) {
		PlayerRecord record = this.record(player.getUUID());
		if (record.pending().isEmpty() || !player.isAlive()) {
			return;
		}
		Winnings rest = Dispenser.dispense(player.level(), player.position().add(0, 0.5, 0), player, record.pending());
		this.store(player.getUUID(), record.withPending(rest));
		player.sendSystemMessage(Component.translatable("message.casinocraft.refund", Money.text(record.pending().coins() - rest.coins())));
	}
}
