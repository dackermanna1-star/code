# Heartwood 32x (Minecraft Java 1.21.11)

A resource pack covering 1,099 of 1,111 block textures, 507 of 615 entity textures (mobs, chests, beds, boats, signs) and the biome colours. Items, menus, particles, paintings and default player skins are still vanilla.

## Install
1. In Minecraft: Options > Resource Packs > Open Pack Folder.
2. Drop `Heartwood-32x-1.21.11.zip` in that folder.
3. Click the arrow on Heartwood to enable it, then Done.

No mods or shaders are needed.

## Build
Needs Python 3 with numpy, scipy, numba and Pillow, plus the official 1.21.11 `client.jar`.

    export MC_JAR=/path/to/client.jar
    python3 tools/heartwood/build.py
    python3 tools/heartwood/package.py pack/Heartwood dist/Heartwood-32x-1.21.11.zip
    python3 tools/heartwood/validate.py pack/Heartwood

## Where the art comes from
Most blocks are painted from scratch by the code here. Mobs, other entities and many functional blocks (redstone parts, lanterns, workstations and similar) are repainted over Mojang's originals, because their layouts are fixed. Check Mojang's usage guidelines before redistributing a built pack. Built packs are not stored in this repository.
