package com.casinocraft.client.render;

import com.casinocraft.currency.Denomination;
import net.minecraft.client.renderer.blockentity.state.BlockEntityRenderState;
import net.minecraft.core.Direction;
import org.jspecify.annotations.Nullable;

/** Snapshot shared by all machine renderers. */
class MachineRenderState extends BlockEntityRenderState {
	Direction facing = Direction.NORTH;
	/** Light for unlit parts; the lamps inside a machine never let it get completely dark. */
	int light;
	/** Continuous time in ticks, for blinking and pulsing. */
	float time;
	double distanceSquared;
	@Nullable Denomination inserted;
	float insertProgress = 1;
}
