package net.alicemod.client.render;

import net.alicemod.client.face.FacePose;
import net.alicemod.client.rig.HairMesh;
import net.alicemod.client.rig.PoseBuffer;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.client.renderer.item.ItemStackRenderState;

public class AliceRenderState extends LivingEntityRenderState {
	public final FacePose face = new FacePose();
	public final PoseBuffer rig = new PoseBuffer();
	public final HairMesh.Sway sway = new HairMesh.Sway();
	public final ItemStackRenderState heldItem = new ItemStackRenderState();
	public float skirtX;
	public float skirtZ;
}
