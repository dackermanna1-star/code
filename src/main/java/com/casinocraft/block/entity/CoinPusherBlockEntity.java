package com.casinocraft.block.entity;

import com.casinocraft.block.Footprint;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.currency.Denomination;
import com.casinocraft.currency.Dispenser;
import com.casinocraft.currency.Money;
import com.casinocraft.currency.Winnings;
import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.game.pusher.PusherBody;
import com.casinocraft.game.pusher.PusherPhysics;
import com.casinocraft.ledger.CasinoAdvancements;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MenuData;
import com.casinocraft.network.CasinoNetworking;
import com.casinocraft.network.PusherSyncPayload;
import com.casinocraft.registry.ModBlockEntities;
import com.casinocraft.registry.ModMenus;
import com.casinocraft.registry.ModSounds;
import com.mojang.serialization.Codec;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.UUID;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.minecraft.core.BlockPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Coin pusher. The server simulates every coin; clients receive only what moved, every other tick, and
 * interpolate in between. The shelf parks itself when nobody plays, which makes an idle machine practically free.
 */
public class CoinPusherBlockEntity extends MachineBlockEntity {
	/** The shelf keeps going for this long after the last coin. */
	private static final int ACTIVE_TICKS = 240;
	/** Somebody who plays without opening the interface keeps the machine reserved for this long. */
	private static final int RESERVED_TICKS = 100;
	private static final int DROP_COOLDOWN = 4;
	private static final int PRIZE_DELAY = 14;
	private static final int MAX_BODIES = 260;
	private static final double VIEW_DISTANCE = 48;
	/** Ticks between two playfield updates. */
	public static final int SYNC_INTERVAL = 2;

	private final PusherPhysics physics = new PusherPhysics(new SplittableRandom(RANDOM.nextLong()));
	private final List<BodyKind> pendingPrizes = new ArrayList<>();
	private boolean filled;
	private boolean running;
	private int activeTicks;
	private int cooldown;
	private int prizeTimer;
	private int soundTimer;
	private double aim;
	private @Nullable UUID player;

	/** Players who already know the whole playfield, and the state of every body they were told about. */
	private final Set<ServerPlayer> viewers = new HashSet<>();
	private final Map<Integer, Long> sentStates = new HashMap<>();

	// Results of the current physics tick
	private long collectedCoins;
	private boolean collectedPrize;
	private boolean collectedAnything;

	// Client state
	private final Map<Integer, FieldBody> field = new HashMap<>();
	private double previousPhase;
	private double currentPhase;
	private int syncClock;
	private Winnings shownTray = Winnings.NONE;
	private long shownCredit;
	private double previousAim;
	private double smoothAim;

	/** A body as seen by a client, moving from its previous to its current state. */
	public static final class FieldBody {
		public final int id;
		public final BodyKind kind;
		private PusherFieldCodec.Entry previous;
		private PusherFieldCodec.Entry current;

		FieldBody(PusherFieldCodec.Entry entry) {
			this.id = entry.id();
			this.kind = entry.kind();
			this.previous = entry;
			this.current = entry;
		}

		public double x(double t) {
			return this.previous.x() + (this.current.x() - this.previous.x()) * t;
		}

		public double y(double t) {
			return this.previous.y() + (this.current.y() - this.previous.y()) * t;
		}

		public double z(double t) {
			return this.previous.z() + (this.current.z() - this.previous.z()) * t;
		}

		public double tiltX(double t) {
			return this.previous.tiltX() + (this.current.tiltX() - this.previous.tiltX()) * t;
		}

		public double tiltZ(double t) {
			return this.previous.tiltZ() + (this.current.tiltZ() - this.previous.tiltZ()) * t;
		}
	}

	public CoinPusherBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.COIN_PUSHER, pos, state);
	}

	@Override
	protected MenuType<?> menuType() {
		return ModMenus.COIN_PUSHER;
	}

	@Override
	protected Footprint.Point trayPoint() {
		return new Footprint.Point(16, 10, 1);
	}

	// --- playing -----------------------------------------------------------------------------------------------------------

	@Override
	protected @Nullable ServerPlayer occupant() {
		ServerPlayer occupant = super.occupant();
		return occupant == null && this.activeTicks > ACTIVE_TICKS - RESERVED_TICKS ? this.findPlayer(this.player) : occupant;
	}

	public boolean dropCoin(ServerPlayer dropper, double position) {
		if (this.cooldown > 0 || !this.claim(dropper)) {
			return false;
		}
		if (this.physics.bodies().size() >= MAX_BODIES) {
			this.refuse(dropper, Component.translatable("message.casinocraft.field_full"));
			return false;
		}
		if (!this.wager(dropper, 1)) {
			return false;
		}
		CasinoConfig.CoinPusher config = CasinoConfig.get().coinPusher;
		if (!dropper.getUUID().equals(this.player)) {
			this.player = dropper.getUUID();
		}
		this.account(this.player).lastWin = 0;
		this.ledger().contribute(Jackpot.COIN_PUSHER, 1);
		this.aim = Math.clamp(position, -PusherPhysics.AIM_LIMIT, PusherPhysics.AIM_LIMIT);
		this.physics.drop(BodyKind.COIN, this.aim);
		this.cooldown = DROP_COOLDOWN;
		this.activeTicks = ACTIVE_TICKS;
		this.rollPrize(BodyKind.GOLD_TOKEN, config.goldTokenChance);
		this.rollPrize(BodyKind.EMERALD, config.emeraldChance);
		this.rollPrize(BodyKind.DIAMOND, config.diamondChance);
		this.rollPrize(BodyKind.JACKPOT_TOKEN, config.jackpotTokenChance);
		this.play(ModSounds.COIN_DROP, 0.5F, 1.1F);
		this.sync();
		return true;
	}

	private void rollPrize(BodyKind prize, double chance) {
		if (RANDOM.nextDouble() < chance) {
			this.queuePrize(prize);
		}
	}

	void queuePrize(BodyKind prize) {
		this.pendingPrizes.add(prize);
		this.prizeTimer = PRIZE_DELAY;
	}

	private void dropPrize() {
		BodyKind prize = this.pendingPrizes.removeFirst();
		double position = (RANDOM.nextDouble() * 2 - 1) * PusherPhysics.AIM_LIMIT;
		this.physics.drop(prize, position);
		this.prizeTimer = PRIZE_DELAY;
		this.play(ModSounds.PRIZE, 0.7F, prize == BodyKind.JACKPOT_TOKEN ? 0.8F : 1.1F);
		this.burst(ParticleTypes.WAX_ON, this.at(16 + position * 16, 23, 26), 12, 0.12, 1);
		ServerPlayer online = this.findPlayer(this.player);
		if (online != null && prize == BodyKind.JACKPOT_TOKEN) {
			CasinoNetworking.notice(online, Component.translatable("message.casinocraft.jackpot_token"));
		}
	}

	private final PusherPhysics.Listener listener = new PusherPhysics.Listener() {
		@Override
		public void onCollected(PusherBody body) {
			CoinPusherBlockEntity.this.collect(body.kind);
		}

		@Override
		public void onLost(PusherBody body) {
			CoinPusherBlockEntity.this.clink(0.25F, 0.7F);
		}

		@Override
		public void onImpact(PusherBody body, double speed) {
			CoinPusherBlockEntity.this.clink((float) Math.min(speed * 3.5, 0.5), 1);
		}
	};

	/** At most one clink every few ticks, or a busy machine would flood players with sounds. */
	private void clink(float volume, float pitch) {
		if (this.soundTimer <= 0) {
			this.soundTimer = 3;
			this.play(ModSounds.COIN_DROP, volume, pitch * (0.92F + RANDOM.nextFloat() * 0.16F));
		}
	}

	/** Credits whoever inserted the last coin; the house keeps it if nobody ever did. */
	void collect(BodyKind kind) {
		if (this.player == null) {
			return;
		}
		PlayerAccount account = this.account(this.player);
		this.collectedAnything = true;
		this.collectedPrize |= kind != BodyKind.COIN;
		switch (kind) {
			case COIN -> this.collectedCoins++;
			case GOLD_TOKEN -> this.collectedCoins += CasinoConfig.get().coinPusher.goldTokenValue;
			case EMERALD -> account.tray = account.tray.plus(new Winnings(0, 1, 0));
			case DIAMOND -> account.tray = account.tray.plus(new Winnings(0, 0, 1));
			case JACKPOT_TOKEN -> {
				long amount = this.ledger().claimJackpot(Jackpot.COIN_PUSHER, 1);
				account.tray = account.tray.plus(Winnings.ofCoins(amount));
				account.lastWin += amount;
				this.recordWin(this.player, amount, true);
				this.play(ModSounds.JACKPOT, 1.4F, 1);
				this.celebrate(this.at(16, 20, 0), true);
				this.announceJackpot(this.player, Jackpot.COIN_PUSHER, amount);
			}
		}
	}

	private void bankCollected() {
		if (this.collectedCoins > 0) {
			PlayerAccount account = this.account(this.player);
			account.tray = account.tray.plus(Winnings.ofCoins(this.collectedCoins));
			account.lastWin += this.collectedCoins;
			this.recordWin(this.player, this.collectedCoins, false);
			this.play(ModSounds.COIN_DROP, 0.8F, 0.95F + RANDOM.nextFloat() * 0.2F);
		}
		if (this.collectedPrize) {
			this.play(ModSounds.PRIZE, 1, 1);
			this.burst(ParticleTypes.WAX_ON, this.at(16, 9, 4), 16, 0.3, 1);
			ServerPlayer online = this.findPlayer(this.player);
			if (online != null) {
				CasinoAdvancements.grant(online, CasinoAdvancements.TREASURE);
			}
		}
		this.collectedCoins = 0;
		this.collectedPrize = false;
		this.collectedAnything = false;
		this.sync();
	}

	@Override
	public void serverTick(ServerLevel level) {
		if (!this.filled) {
			this.physics.fillInitial();
			this.filled = true;
			this.setChanged();
		}
		this.cooldown--;
		this.soundTimer--;
		if (super.occupant() != null) {
			this.activeTicks = Math.max(this.activeTicks, 40);
		}
		boolean wasRunning = this.running;
		this.running = this.activeTicks > 0;
		if (this.running) {
			this.activeTicks--;
			if (!this.pendingPrizes.isEmpty() && --this.prizeTimer <= 0) {
				this.dropPrize();
			}
			this.physics.tick(this.listener);
			if (this.collectedAnything) {
				this.bankCollected();
			}
			this.setChanged();
		}
		// A parked machine only has to look out for new viewers.
		if (this.running ? level.getGameTime() % SYNC_INTERVAL == 0 : wasRunning || level.getGameTime() % 10 == 0) {
			this.syncField(level);
		}
	}

	private void syncField(ServerLevel level) {
		Vec3 center = this.center();
		Collection<ServerPlayer> tracking = PlayerLookup.tracking(this);
		this.viewers.removeIf(viewer -> viewer.isRemoved() || !tracking.contains(viewer) || viewer.distanceToSqr(center) > VIEW_DISTANCE * VIEW_DISTANCE);
		List<ServerPlayer> newcomers = tracking.stream()
			.filter(viewer -> !this.viewers.contains(viewer) && viewer.distanceToSqr(center) <= VIEW_DISTANCE * VIEW_DISTANCE).toList();

		if (this.viewers.isEmpty()) {
			this.sentStates.clear();
		} else {
			byte[] changes = this.encodeChanges();
			if (this.running || changes.length > 0) {
				PusherSyncPayload payload = new PusherSyncPayload(this.worldPosition, false, this.encodedPhase(), changes);
				this.viewers.forEach(viewer -> CasinoNetworking.send(viewer, payload));
			}
		}
		if (!newcomers.isEmpty()) {
			PusherSyncPayload payload = new PusherSyncPayload(this.worldPosition, true, this.encodedPhase(), this.encodeAll());
			newcomers.forEach(viewer -> CasinoNetworking.send(viewer, payload));
			if (this.viewers.isEmpty()) {
				this.physics.bodies().forEach(body -> this.sentStates.put(body.id, PusherFieldCodec.state(body)));
			}
			this.viewers.addAll(newcomers);
		}
	}

	/** Negative values mark a parked shelf. */
	private int encodedPhase() {
		return this.running ? this.physics.phase() : -1 - this.physics.phase();
	}

	private byte[] encodeAll() {
		ByteBuffer buffer = ByteBuffer.allocate(this.physics.bodies().size() * PusherFieldCodec.BYTES_PER_BODY);
		this.physics.bodies().forEach(body -> PusherFieldCodec.write(buffer, body));
		return buffer.array();
	}

	private byte[] encodeChanges() {
		List<PusherBody> bodies = this.physics.bodies();
		ByteBuffer buffer = ByteBuffer.allocate((bodies.size() + this.sentStates.size()) * PusherFieldCodec.BYTES_PER_BODY);
		Set<Integer> gone = new HashSet<>(this.sentStates.keySet());
		for (PusherBody body : bodies) {
			gone.remove(body.id);
			Long state = PusherFieldCodec.state(body);
			if (!state.equals(this.sentStates.put(body.id, state))) {
				PusherFieldCodec.write(buffer, body);
			}
		}
		for (int id : gone) {
			this.sentStates.remove(id);
			PusherFieldCodec.writeRemoval(buffer, id);
		}
		return Arrays.copyOf(buffer.array(), buffer.position());
	}

	@Override
	protected void settleEverything() {
		if (this.collectedAnything) {
			this.bankCollected();
		}
	}

	// --- interaction -------------------------------------------------------------------------------------------------------

	private void collectTray(ServerPlayer collector, boolean toCredit) {
		PlayerAccount account = this.account(collector.getUUID());
		Winnings tray = account.tray;
		if (tray.isEmpty()) {
			this.refuse(collector, Component.translatable("message.casinocraft.nothing_to_collect"));
			return;
		}
		if (toCredit) {
			account.credit += tray.coins();
			account.tray = new Winnings(0, tray.emeralds(), tray.diamonds());
			this.play(ModSounds.COIN_INSERT, 0.8F, 1);
		} else {
			account.tray = Dispenser.dispense((ServerLevel) this.level, this.tray(), collector, tray);
			this.play(ModSounds.PAYOUT, 0.9F, 1);
		}
		CasinoNetworking.notice(collector, Component.translatable("message.casinocraft.collected", Money.text(tray.coins() - account.tray.coins())));
		this.sync();
	}

	@Override
	public void use(ServerPlayer user, Footprint.Point hit) {
		if (hit.inside(3, 7.6, 29, 11.4) && !this.tray(user.getUUID()).isEmpty()) {
			this.collectTray(user, false);
		} else if (hit.inside(13.5, 5.6, 18.5, 7.6)) {
			this.dropCoin(user, this.aim);
		} else if (hit.inside(5, 5.6, 8.4, 7.6)) {
			this.nudgeAim(user, -0.1);
		} else if (hit.inside(23.6, 5.6, 27, 7.6)) {
			this.nudgeAim(user, 0.1);
		} else {
			this.open(user);
		}
	}

	private void nudgeAim(ServerPlayer user, double amount) {
		if (this.claim(user)) {
			this.aim = Math.clamp(this.aim + amount, -PusherPhysics.AIM_LIMIT, PusherPhysics.AIM_LIMIT);
			this.play(ModSounds.BUTTON, 0.6F, 1);
			this.sync();
		}
	}

	/** A coin held against the glass goes straight into the chute at that position. */
	@Override
	public void useMoney(ServerPlayer user, ItemStack stack, int count, Footprint.Point hit) {
		boolean intoChute = count == 1 && hit.v() > 11.4 && Denomination.of(stack) == Denomination.COIN;
		if (this.claim(user) && (!intoChute || this.cooldown <= 0) && this.insertFromHand(user, stack, count) > 0 && intoChute) {
			this.dropCoin(user, (hit.u() - 16) / 16);
		}
	}

	@Override
	protected void handleGameAction(ServerPlayer user, MachineAction action, int a, int b) {
		switch (action) {
			case PUSHER_DROP -> this.dropCoin(user, a / 1000.0);
			case PUSHER_AIM -> {
				if (this.claim(user)) {
					this.aim = Math.clamp(a / 1000.0, -PusherPhysics.AIM_LIMIT, PusherPhysics.AIM_LIMIT);
					this.sync();
				}
			}
			case PUSHER_COLLECT -> this.collectTray(user, a == 1);
			default -> {
			}
		}
	}

	@Override
	protected void writeGameData(PlayerAccount account, UUID id, long[] data) {
		data[MenuData.PUSHER_TRAY] = account.tray.coins();
		data[MenuData.PUSHER_EMERALDS] = account.tray.emeralds();
		data[MenuData.PUSHER_DIAMONDS] = account.tray.diamonds();
	}

	public int bodyCount() {
		return this.physics.bodies().size();
	}

	// --- client ------------------------------------------------------------------------------------------------------------

	public void applyFieldSync(PusherSyncPayload payload) {
		if (payload.full()) {
			this.field.clear();
		}
		// Whatever is not mentioned stays where it is.
		this.field.values().forEach(body -> body.previous = body.current);
		PusherFieldCodec.read(payload.data(), entry -> {
			if (entry.kind() == null) {
				this.field.remove(entry.id());
				return;
			}
			FieldBody body = this.field.get(entry.id());
			if (body == null || body.kind != entry.kind()) {
				this.field.put(entry.id(), new FieldBody(entry));
			} else {
				body.current = entry;
			}
		});
		this.running = payload.phase() >= 0;
		double phase = this.running ? payload.phase() : -1 - payload.phase();
		this.previousPhase = payload.full() ? phase : this.currentPhase;
		if (phase < this.previousPhase - PusherPhysics.SHELF_PERIOD / 2.0) {
			this.previousPhase -= PusherPhysics.SHELF_PERIOD;
		}
		this.currentPhase = phase;
		this.syncClock = 0;
	}

	@Override
	public void clientTick(Level level) {
		super.clientTick(level);
		this.syncClock++;
		this.previousAim = this.smoothAim;
		this.smoothAim += (this.aim - this.smoothAim) * 0.45;
	}

	/** How far the client has moved from the previous to the latest update, from 0 to 1. */
	public double syncProgress(float partialTick) {
		return Math.min((this.syncClock + partialTick) / SYNC_INTERVAL, 1);
	}

	public Collection<FieldBody> field() {
		return this.field.values();
	}

	public double shelfFront(double progress) {
		return PusherPhysics.shelfFront(this.previousPhase + (this.currentPhase - this.previousPhase) * progress);
	}

	public boolean isRunning() {
		return this.running;
	}

	public double aim(float partialTick) {
		return this.previousAim + (this.smoothAim - this.previousAim) * partialTick;
	}

	public Winnings shownTray() {
		return this.shownTray;
	}

	public long shownCredit() {
		return this.shownCredit;
	}

	// --- persistence -------------------------------------------------------------------------------------------------------

	@Override
	protected void saveGame(ValueOutput output) {
		output.putBoolean("filled", this.filled);
		output.putInt("phase", this.physics.phase());
		output.putInt("active_ticks", this.activeTicks);
		output.putDouble("aim", this.aim);
		output.store("field", Codec.BYTE_BUFFER, ByteBuffer.wrap(this.encodeAll()));
		output.putIntArray("pending_prizes", this.pendingPrizes.stream().mapToInt(BodyKind::ordinal).toArray());
		output.storeNullable("last_player", UUIDUtil.CODEC, this.player);
	}

	@Override
	protected void loadGame(ValueInput input) {
		this.filled = input.getBooleanOr("filled", false);
		this.activeTicks = input.getIntOr("active_ticks", 0);
		this.aim = Math.clamp(input.getDoubleOr("aim", 0), -PusherPhysics.AIM_LIMIT, PusherPhysics.AIM_LIMIT);
		this.player = input.read("last_player", UUIDUtil.CODEC).orElse(null);
		List<PusherBody> bodies = new ArrayList<>();
		input.read("field", Codec.BYTE_BUFFER).ifPresent(buffer -> {
			byte[] data = new byte[buffer.remaining()];
			buffer.duplicate().get(data);
			PusherFieldCodec.read(data, entry -> bodies.add(entry.toBody()));
		});
		this.physics.load(input.getIntOr("phase", 0), bodies);
		this.pendingPrizes.clear();
		for (int kind : input.getIntArray("pending_prizes").orElse(new int[0])) {
			this.pendingPrizes.add(BodyKind.byId(kind));
		}
	}

	@Override
	protected void writePublic(ValueOutput output) {
		output.putDouble("aim", this.aim);
		ServerPlayer occupant = this.occupant();
		UUID shown = occupant != null ? occupant.getUUID() : this.player;
		if (shown != null) {
			output.store("tray", Winnings.CODEC, this.tray(shown));
			output.putLong("credit", this.credit(shown));
		}
	}

	@Override
	protected void readPublic(ValueInput input) {
		this.aim = input.getDoubleOr("aim", 0);
		this.shownTray = input.read("tray", Winnings.CODEC).orElse(Winnings.NONE);
		this.shownCredit = input.getLongOr("credit", 0);
	}
}
