# 140 Lawrence Ave, Brooklyn (with 122 Lawrence Ave next door)

Real-scale model of both buildings as they looked in the 1980s tax photos.

- `140-lawrence-ave.glb`: both buildings, game-ready (metres, about 38k triangles, textures included)
- `build.py`: builds the whole scene; `render.py`: makes images; `export.py`: writes the GLB
- `data/`: outlines and roof shapes from the NYC 3D Building Model, converted to feet with the origin at 140's street corner

## Run

    pip install bpy==5.3.1 numpy      # needs Python 3.13
    python build.py
    python render.py hero 2400 1500 48 "$PWD/hero.png"     # views: hero, house, photo, aerial, front
    python export.py

## What is measured and what is guessed

| Part | Source |
|---|---|
| Footprints, heights, rooftop structures | NYC 3D Building Model and Building Footprints (`5zhs-2jue`) |
| Window grid, A/C units, stair slits, fascia, canopy, side door, street light | Measured on the 1980s tax photo, block 5423 lot 14 |
| House gable, porch, windows, door, chimney, picket fence | Read off the 1980s tax photo, block 5423 lot 12 |
| Camera for the `photo` view | Solved from 13 matching points |
| Back of 140, far side of the house, rooftop equipment, entrance details, curtains | Guesses |
| Backdrop buildings | Real shapes, generic windows |

Buildings directly across the street are left out so they do not block the view.
The house sits about 3 ft from where the tax photo suggests; the city outline was used.
The tax photos belong to the NYC Municipal Archives and are not included. Commercial use needs their permission.
