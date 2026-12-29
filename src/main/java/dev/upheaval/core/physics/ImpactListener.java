package dev.upheaval.core.physics;

/** Receives the hardest contact a body made during one tick. */
@FunctionalInterface
public interface ImpactListener {
    ImpactListener NONE = (body, x, y, z, nx, ny, nz, speed) -> { };

    /**
     * @param speed approach speed along the contact normal, m/s
     */
    void onImpact(int body, double x, double y, double z, float nx, float ny, float nz, float speed);
}
