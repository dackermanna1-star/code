package dev.upheaval.client.render;

import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3fc;

/** Cheap visibility test: a cone around the view direction that encloses the whole frustum. */
final class ViewCone {
    double x;
    double y;
    double z;
    private float fx;
    private float fy;
    private float fz;
    private float cos;
    private float sin;

    void update(Camera camera) {
        Vec3 p = camera.position();
        this.x = p.x;
        this.y = p.y;
        this.z = p.z;
        Vector3fc f = camera.forwardVector();
        this.fx = f.x();
        this.fy = f.y();
        this.fz = f.z();
        Minecraft mc = Minecraft.getInstance();
        // Allow for sprinting, flying and speed effects widening the view.
        double half = Math.toRadians(Math.min(mc.options.fov().get() * 1.25, 150)) * 0.5;
        double aspect = (double) mc.getWindow().getWidth() / Math.max(mc.getWindow().getHeight(), 1);
        double corner = Math.atan(Math.tan(half) * Math.sqrt(1 + aspect * aspect));
        this.cos = (float) Math.cos(corner);
        this.sin = (float) Math.sin(corner);
    }

    /** Takes a camera-relative position. */
    boolean sees(float dx, float dy, float dz, float radius) {
        float along = dx * this.fx + dy * this.fy + dz * this.fz;
        float d2 = dx * dx + dy * dy + dz * dz;
        float across = (float) Math.sqrt(Math.max(d2 - along * along, 0f));
        return across * this.cos - along * this.sin <= radius;
    }
}
