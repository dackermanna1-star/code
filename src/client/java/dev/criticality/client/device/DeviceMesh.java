package dev.criticality.client.device;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import java.io.BufferedReader;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.joml.Vector3f;

/** Quad mesh parsed from the small OBJ dialect written by {@code tools/gen_devices.py}. */
final class DeviceMesh {
	private static final int STRIDE = 8;

	private final float[] vertices;
	/** Vertices from here on belong to the transport cradle, which is left behind when the device is dropped. */
	private final int cradleStart;

	private DeviceMesh(float[] vertices, int cradleStart) {
		this.vertices = vertices;
		this.cradleStart = cradleStart;
	}

	static DeviceMesh parse(BufferedReader reader) throws IOException {
		List<float[]> v = new ArrayList<>();
		List<float[]> vt = new ArrayList<>();
		List<float[]> vn = new ArrayList<>();
		List<float[]> out = new ArrayList<>();
		int cradle = -1;
		String line;
		while ((line = reader.readLine()) != null) {
			String[] p = line.split(" ");
			switch (p[0]) {
				case "v" -> v.add(floats(p));
				case "vt" -> vt.add(floats(p));
				case "vn" -> vn.add(floats(p));
				case "g" -> {
					if (p[1].equals("cradle")) {
						cradle = out.size();
					}
				}
				case "f" -> {
					if (p.length != 5) {
						throw new IOException("Expected quads, got: " + line);
					}
					for (int i = 1; i < 5; i++) {
						String[] index = p[i].split("/");
						float[] a = v.get(Integer.parseInt(index[0]) - 1);
						float[] b = vt.get(Integer.parseInt(index[1]) - 1);
						float[] c = vn.get(Integer.parseInt(index[2]) - 1);
						out.add(new float[]{a[0], a[1], a[2], b[0], b[1], c[0], c[1], c[2]});
					}
				}
				default -> {
				}
			}
		}
		float[] packed = new float[out.size() * STRIDE];
		for (int i = 0; i < out.size(); i++) {
			System.arraycopy(out.get(i), 0, packed, i * STRIDE, STRIDE);
		}
		return new DeviceMesh(packed, cradle < 0 ? out.size() : cradle);
	}

	private static float[] floats(String[] parts) {
		float[] f = new float[parts.length - 1];
		for (int i = 0; i < f.length; i++) {
			f[i] = Float.parseFloat(parts[i + 1]);
		}
		return f;
	}

	void emit(PoseStack.Pose pose, VertexConsumer out, int light, int overlay, boolean cradle) {
		int end = (cradle ? vertices.length / STRIDE : cradleStart) * STRIDE;
		Vector3f position = new Vector3f();
		Vector3f normal = new Vector3f();
		for (int i = 0; i < end; i += STRIDE) {
			pose.pose().transformPosition(vertices[i], vertices[i + 1], vertices[i + 2], position);
			pose.transformNormal(vertices[i + 5], vertices[i + 6], vertices[i + 7], normal);
			out.addVertex(position.x, position.y, position.z, -1, vertices[i + 3], vertices[i + 4], overlay, light, normal.x, normal.y, normal.z);
		}
	}
}
