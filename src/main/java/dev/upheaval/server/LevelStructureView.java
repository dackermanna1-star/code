package dev.upheaval.server;

import dev.upheaval.core.Matter;
import dev.upheaval.core.structure.StructureView;
import dev.upheaval.world.BlockMaterial;
import dev.upheaval.world.LevelVoxelField;
import dev.upheaval.world.Materials;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/** Presents the level to the structural solver. */
final class LevelStructureView implements StructureView {
    private final ServerLevel level;
    private final LevelVoxelField field;
    private final BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();

    LevelStructureView(ServerLevel level, LevelVoxelField field) {
        this.level = level;
        this.field = field;
    }

    @Override
    public @Nullable Matter matter(int x, int y, int z) {
        BlockState s = this.field.state(x, y, z);
        if (s == null || s.isAir()) {
            return null;
        }
        BlockMaterial m = Materials.of(s);
        return m.structural() ? m.matter() : null;
    }

    @Override
    public boolean natural(int x, int y, int z) {
        BlockState s = this.field.state(x, y, z);
        return s != null && Materials.of(s).natural();
    }

    @Override
    public boolean immovable(int x, int y, int z) {
        BlockState s = this.field.state(x, y, z);
        if (s == null) {
            // Unloaded chunks hold everything up; the sky does not.
            return !this.level.isOutsideBuildHeight(y);
        }
        return !s.isAir() && Materials.of(s).structural() && !Protection.canAffect(this.level, this.pos.set(x, y, z), s);
    }
}
