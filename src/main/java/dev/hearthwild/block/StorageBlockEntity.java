package dev.hearthwild.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.NonNullList;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.ContainerHelper;
import net.minecraft.world.entity.ContainerUser;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.entity.RandomizableContainerBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

public class StorageBlockEntity extends RandomizableContainerBlockEntity {
	private static final int SIZE = 27;
	private NonNullList<ItemStack> items = NonNullList.withSize(SIZE, ItemStack.EMPTY);

	public StorageBlockEntity(BlockPos pos, BlockState state) {
		super(HwBlocks.STORAGE, pos, state);
	}

	@Override
	protected void saveAdditional(ValueOutput out) {
		super.saveAdditional(out);
		if (!trySaveLootTable(out)) {
			ContainerHelper.saveAllItems(out, items);
		}
	}

	@Override
	protected void loadAdditional(ValueInput in) {
		super.loadAdditional(in);
		items = NonNullList.withSize(SIZE, ItemStack.EMPTY);
		if (!tryLoadLootTable(in)) {
			ContainerHelper.loadAllItems(in, items);
		}
	}

	@Override
	public int getContainerSize() {
		return SIZE;
	}

	@Override
	protected NonNullList<ItemStack> getItems() {
		return items;
	}

	@Override
	protected void setItems(NonNullList<ItemStack> items) {
		this.items = items;
	}

	@Override
	protected Component getDefaultName() {
		return getBlockState().getBlock().getName();
	}

	@Override
	protected AbstractContainerMenu createMenu(int id, Inventory inventory) {
		return ChestMenu.threeRows(id, inventory, this);
	}

	@Override
	public void startOpen(ContainerUser user) {
		creak(0.9F);
	}

	@Override
	public void stopOpen(ContainerUser user) {
		creak(0.75F);
	}

	private void creak(float pitch) {
		if (level != null && !level.isClientSide()) {
			boolean metal = getBlockState().getSoundType() == HwBlocks.METAL;
			level.playSound(null, worldPosition, metal ? SoundEvents.COPPER_DOOR_OPEN : SoundEvents.BARREL_OPEN, SoundSource.BLOCKS, 0.4F, pitch + level.random.nextFloat() * 0.1F);
		}
	}
}
