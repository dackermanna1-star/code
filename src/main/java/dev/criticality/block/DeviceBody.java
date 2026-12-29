package dev.criticality.block;

/**
 * Physical casing of a device.
 *
 * @param model    name of the mesh and texture under {@code assets/criticality/{models,textures}/device}
 * @param length   overall length in blocks (height for upright bodies)
 * @param radius   radius in blocks
 * @param upright  stands on its base instead of lying in a cradle
 * @param lift     height of the body axis above the floor when lying down
 */
public record DeviceBody(String model, float length, float radius, boolean upright, float lift) {
	public static final DeviceBody LITTLE_BOY = new DeviceBody("little_boy", 3.0F, 0.36F, false, 0.52F);
	public static final DeviceBody FAT_MAN = new DeviceBody("fat_man", 3.25F, 0.76F, false, 0.92F);
	public static final DeviceBody TSAR_BOMBA = new DeviceBody("tsar_bomba", 6.4F, 0.9F, false, 1.06F);
	public static final DeviceBody TRINITY = new DeviceBody("trinity", 1.95F, 0.78F, true, 0.0F);
	public static final DeviceBody CASTLE_BRAVO = new DeviceBody("castle_bravo", 4.2F, 0.66F, false, 0.82F);
	public static final DeviceBody DAVY_CROCKETT = new DeviceBody("davy_crockett", 1.0F, 0.17F, false, 0.30F);
	public static final DeviceBody EXPERIMENTAL = new DeviceBody("experimental", 1.0F, 0.45F, true, 0.0F);
}
