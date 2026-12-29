package dev.upheaval.client.sim;

import dev.upheaval.core.FastRandom;
import dev.upheaval.core.Matter;
import dev.upheaval.world.BlockMaterial;
import dev.upheaval.world.Materials;
import it.unimi.dsi.fastutil.floats.FloatArrayList;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.ints.IntOpenHashSet;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.client.renderer.block.model.BlockModelPart;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.state.BlockState;
import org.joml.Vector3f;
import org.joml.Vector3fc;

/**
 * The real block models of a falling chunk, baked once into flat arrays around the chunk's centre. Faces between
 * neighbouring blocks are dropped. Chunks of natural material get their lattice corners pushed about, so a piece of
 * cliff looks like broken rock instead of a stack of cubes.
 */
public final class ChunkMesh {
    public final int quads;
    public final float[] positions;
    public final float[] normals;
    public final float[] uvs;
    public final int[] colours;
    public final float radius;

    private ChunkMesh(int quads, float[] positions, float[] normals, float[] uvs, int[] colours, float radius) {
        this.quads = quads;
        this.positions = positions;
        this.normals = normals;
        this.uvs = uvs;
        this.colours = colours;
        this.radius = radius;
    }

    public static ChunkMesh bake(Level level, BlockPos near, byte[] offsets, BlockState[] states, long seed) {
        FloatArrayList pos = new FloatArrayList();
        FloatArrayList nrm = new FloatArrayList();
        FloatArrayList uv = new FloatArrayList();
        IntArrayList col = new IntArrayList();
        IntOpenHashSet solid = new IntOpenHashSet();
        for (int i = 0; i < states.length; i++) {
            if (states[i].canOcclude() && states[i].isCollisionShapeFullBlock(level, near)) {
                solid.add(key(offsets[i * 3], offsets[i * 3 + 1], offsets[i * 3 + 2]));
            }
        }
        var renderer = Minecraft.getInstance().getBlockRenderer();
        var colours = Minecraft.getInstance().getBlockColors();
        RandomSource random = RandomSource.create();
        Vector3f[] v = {new Vector3f(), new Vector3f(), new Vector3f(), new Vector3f()};
        Vector3f e1 = new Vector3f();
        Vector3f e2 = new Vector3f();
        float radius = 0f;
        for (int i = 0; i < states.length; i++) {
            BlockState s = states[i];
            if (s.getRenderShape() != RenderShape.MODEL) {
                continue;
            }
            int ox = offsets[i * 3];
            int oy = offsets[i * 3 + 1];
            int oz = offsets[i * 3 + 2];
            float rough = roughness(Materials.of(s));
            random.setSeed(seed + i);
            List<BlockModelPart> parts = renderer.getBlockModel(s).collectParts(random);
            for (BlockModelPart part : parts) {
                for (int d = 0; d <= 6; d++) {
                    Direction dir = d < 6 ? Direction.values()[d] : null;
                    if (dir != null && solid.contains(key(ox + 2 * dir.getStepX(), oy + 2 * dir.getStepY(), oz + 2 * dir.getStepZ()))) {
                        continue;
                    }
                    for (BakedQuad q : part.getQuads(dir)) {
                        for (int k = 0; k < 4; k++) {
                            Vector3fc p = q.position(k);
                            v[k].set(p.x() + ox * 0.5f - 0.5f, p.y() + oy * 0.5f - 0.5f, p.z() + oz * 0.5f - 0.5f);
                            if (rough > 0f) {
                                roughen(v[k], ox, oy, oz, solid, rough, seed);
                            }
                            radius = Math.max(radius, v[k].length());
                            pos.add(v[k].x);
                            pos.add(v[k].y);
                            pos.add(v[k].z);
                            long packed = q.packedUV(k);
                            uv.add(Float.intBitsToFloat((int) (packed >> 32)));
                            uv.add(Float.intBitsToFloat((int) packed));
                        }
                        // Corners may have moved, so derive the normal from the geometry.
                        v[2].sub(v[0], e1);
                        v[3].sub(v[1], e2);
                        e1.cross(e2);
                        if (e1.lengthSquared() < 1e-9f) {
                            e1.set(q.direction().getStepX(), q.direction().getStepY(), q.direction().getStepZ());
                        }
                        e1.normalize();
                        nrm.add(e1.x);
                        nrm.add(e1.y);
                        nrm.add(e1.z);
                        col.add(q.isTinted() ? colours.getColor(s, level, near, q.tintIndex()) | 0xFF000000 : -1);
                    }
                }
            }
        }
        return new ChunkMesh(col.size(), pos.toFloatArray(), nrm.toFloatArray(), uv.toFloatArray(), col.toIntArray(), radius);
    }

    private static float roughness(BlockMaterial m) {
        if (!m.natural()) {
            return m.matter() == Matter.MASONRY ? 0.05f : 0f;
        }
        return switch (m.matter()) {
            case ROCK, ICE -> 0.19f;
            case SOIL, TURF, CLAY -> 0.15f;
            case SAND, GRAVEL -> 0.12f;
            default -> 0f;
        };
    }

    /**
     * Displaces a vertex by noise that depends only on where it is, so shared corners move together and the surface
     * stays closed. Corners on the outside of the chunk are also pulled in, which knocks off the cube silhouette.
     */
    private static void roughen(Vector3f v, int ox, int oy, int oz, IntOpenHashSet solid, float amount, long seed) {
        int ix = Math.round(v.x * 2f);
        int iy = Math.round(v.y * 2f);
        int iz = Math.round(v.z * 2f);
        float nx = FastRandom.hash(ix, iy, iz, seed) * 2f - 1f;
        float ny = FastRandom.hash(ix, iy, iz, seed + 1) * 2f - 1f;
        float nz = FastRandom.hash(ix, iy, iz, seed + 2) * 2f - 1f;
        // Count which of the eight cells around this lattice point are filled, and lean towards their centre.
        float cx = 0f;
        float cy = 0f;
        float cz = 0f;
        int filled = 0;
        for (int c = 0; c < 8; c++) {
            int sx = (c & 1) * 2 - 1;
            int sy = (c >> 1 & 1) * 2 - 1;
            int sz = (c >> 2) * 2 - 1;
            if (solid.contains(key(ix + sx, iy + sy, iz + sz))) {
                filled++;
                cx += sx;
                cy += sy;
                cz += sz;
            }
        }
        float pull = filled == 0 ? 0f : amount * 0.85f / filled;
        v.add(nx * amount * 0.6f + cx * pull, ny * amount * 0.6f + cy * pull, nz * amount * 0.6f + cz * pull);
    }

    private static int key(int x, int y, int z) {
        return x + 512 << 20 | y + 512 << 10 | z + 512;
    }
}
