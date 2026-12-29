package dev.criticality.client.device;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.criticality.Criticality;
import dev.criticality.block.DeviceBody;
import dev.criticality.block.NuclearDeviceBlock;
import dev.criticality.registry.ModBlocks;
import java.io.BufferedReader;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

/** Loads the meshes of all casings and draws them for blocks, entities and items alike. */
public final class DeviceModels implements ResourceManagerReloadListener {
	public static final Identifier ID = Criticality.id("device_models");
	/** Beyond this distance the simplified mesh is indistinguishable from the detailed one. */
	private static final double DETAIL_DISTANCE_SQR = 20.0 * 20.0;

	private record Model(DeviceMesh near, DeviceMesh far, RenderType renderType) {
	}

	private static volatile Map<String, Model> models = Map.of();

	@Override
	public void onResourceManagerReload(ResourceManager manager) {
		Map<String, Model> loaded = new HashMap<>();
		for (NuclearDeviceBlock block : ModBlocks.DEVICES) {
			String name = block.body().model();
			try {
				loaded.put(name, new Model(read(manager, name), read(manager, name + "_far"),
						RenderTypes.entityCutoutNoCull(Criticality.id("textures/device/" + name + ".png"))));
			} catch (IOException | RuntimeException e) {
				Criticality.LOGGER.error("Could not load the mesh of {}", name, e);
			}
		}
		models = Map.copyOf(loaded);
	}

	private static DeviceMesh read(ResourceManager manager, String name) throws IOException {
		try (BufferedReader reader = manager.openAsReader(Criticality.id("models/device/" + name + ".obj"))) {
			return DeviceMesh.parse(reader);
		}
	}

	/** Submits a casing in its own space: the body axis along +Z with the nose in front, or standing along +Y. */
	static void submit(DeviceBody body, PoseStack pose, SubmitNodeCollector collector, int light, int overlay, boolean cradle, double distanceSqr) {
		Model model = models.get(body.model());
		if (model != null) {
			DeviceMesh mesh = distanceSqr < DETAIL_DISTANCE_SQR ? model.near : model.far;
			collector.submitCustomGeometry(pose, model.renderType, (p, out) -> mesh.emit(p, out, light, overlay, cradle));
		}
	}

	/** Moves from the bottom centre of the device to the origin of its mesh, facing {@code yRot}. */
	static void orient(DeviceBody body, PoseStack pose, float yRot) {
		pose.translate(0.0F, body.lift(), 0.0F);
		pose.mulPose(Axis.YP.rotationDegrees(-yRot));
	}
}
