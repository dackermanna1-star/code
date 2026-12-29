# Ashlar

A complete redesign of Minecraft's HUD, inventories and menus for **Minecraft 1.21.11** on **Fabric**.

*Ashlar* is masonry made of finely cut, square stones with thin joints. That is the idea behind the
whole interface: solid blocks, thin gaps, light from above, corners cut in whole pixels. Everything
is drawn from one small set of colours, shapes and motions, so the hotbar, a chest and the video
settings look like parts of the same thing, and still like Minecraft.

![HUD](docs/hud.png)

| | |
|---|---|
| ![Title screen](docs/title.png) | ![Inventory](docs/inventory.png) |
| ![Settings](docs/settings.png) | ![Arranging the HUD](docs/editor.png) |

## What it does

**HUD.** Health, armour, hunger, air, experience, hotbar, held item name, status effects with timers,
worn equipment that is about to break, boss bars and scoreboard. Bars react to damage, healing and
hunger, dim when nothing is happening, and come back the moment something does. The default layout
occupies the same area as the original. The crosshair has several styles and reacts to targets and
attack charge.

**Inventories.** Every vanilla container is restyled: player and creative inventory, chests, furnaces,
crafting, brewing, enchanting, trading, mounts and the rest. Slots stay where they are and behave
exactly as before. New: `Ctrl+F` (`Cmd+F` on a Mac) finds items in an open container by name, id or
enchantment and dims everything else. Tooltips show durability and food values.

**Menus.** Title screen and pause menu use a navigation column over the panorama or the world. All
other screens share the same buttons, switches, sliders, lists, tabs and text fields, and so do
screens of other mods wherever they use the game's own widgets.

**Yours to change.** Five themes, nine accents plus a custom colour, opacity, corner style, three
typefaces (pixel blocks, smooth outlines or the game's own), compact or expanded HUD. Every HUD part can be moved, resized and hidden by dragging it.
Each area can be switched back to the original look on its own.

**Accessible.** High contrast, reduced motion, numbers on bars, text shadows. Whatever theme and
accent are chosen, text colours are adjusted until they are readable. HUD parts cannot leave the
screen, and bars that are not full are never dimmed.

## Installing

1. Install [Fabric Loader](https://fabricmc.net/use/installer/) 0.19.2 or newer for Minecraft 1.21.11.
2. Put these two files into the `mods` folder of your game directory
   (macOS: `~/Library/Application Support/minecraft/mods`):
   - [Fabric API](https://modrinth.com/mod/fabric-api) 0.141.0 or newer for 1.21.11
   - `ashlar-1.1.0+1.21.11.jar`
3. Optional: [Mod Menu](https://modrinth.com/mod/modmenu) adds a settings button to its list.

Ashlar only runs on the client. Servers do not need it and cannot tell that it is there.

## Settings

Open **Options → Interface…**, or bind a key under *Controls → Key Binds → Ashlar*. Changes apply
immediately. They are stored in `config/ashlar.json`; a value that is not valid is ignored without
affecting the others.

| Page | Contents |
|---|---|
| Appearance | Theme, accent, panel opacity, corners, typeface, which areas are restyled |
| HUD | Layout, scale, background, idle behaviour, and options for each part |
| Crosshair | Style, colour, size, gap, thickness, feedback, with a live preview |
| Inventory | Search, "Inventory" caption, tooltip details |
| Accessibility | Reduced motion, animation speed, high contrast, numbers, text shadows |

**Arrange HUD** opens the editor: drag to move (hold `Shift` to ignore the guides), scroll to resize,
right-click to hide. With the keyboard: `Tab` selects, arrow keys move, `+` and `-` resize, `Delete`
hides. Positions are stored relative to the nearest edge or corner, so they carry over to other window
sizes and GUI scales.

## Building

You need a JDK 21. The Gradle wrapper downloads everything else.

```bash
./gradlew build
```

The mod is `build/libs/ashlar-1.1.0+1.21.11.jar`. Other useful tasks:

| Task | Purpose |
|---|---|
| `./gradlew runClient` | Starts the game with the mod |
| `./gradlew test` | Unit tests: colours and contrast, settings file, HUD placement, animation, search |
| `./gradlew runClientGameTest` | Starts a real client, uses the interface with mouse and keyboard, and saves pictures of about 90 screens to `build/run/clientGameTest/screenshots` |

Set `ASHLAR_TOUR=tests` to run only the checks, or name parts of the tour (`menus`, `hud`,
`containers`, `ingame`, `settings`, `rare`, `looks`, `sizes`).

## How it is put together

```
src/main/java/dev/ashlar
├── config/   Options with their own defaults, validation and JSON form
├── theme/    Themes, accents and the palette every colour comes from
├── anim/     Springs and transitions; all respect "reduced motion"
├── draw/     Canvas (blocks, wells, panels, icons, text), corner shapes, typeface
├── widget/   Presentation of buttons, switches and sliders
├── skin/     Themed painters that stand in for vanilla sprites and textures
├── hud/      One view per HUD part, and where each part goes
├── screen/   Title, pause, container search, HUD editor, settings
└── mixin/    The hooks into the game
src/gametest  Tests that run inside a real client
tools/        Sources of the icons and fonts, and the scripts that build them
```

**Restyling instead of replacing.** Except for its own settings, Ashlar has no screens of its own.
When the game asks for a GUI sprite such as `widget/button`, a painter draws the themed version at the
same place. The screens keep their logic, so clicking, dragging, shortcuts, narration and multiplayer
behave as before. Screens of other mods that use the game's own widgets match without knowing about
Ashlar; widgets they draw themselves, such as Sodium's settings list, keep their look.

**HUD.** Each part takes the place of its vanilla counterpart through Fabric's HUD API. When a part is
switched off or something unexpected is active, the original one draws.

**Mixins.** Small wrappers and injections. There are no overwrites and no redirects, and nothing
touches packets, inventories or the world.

**Resource packs.** Images from a pack that a *server* sends always win over the skin, so servers with
custom menus keep working. Packs you install yourself still change items, blocks and everything else,
but the interface keeps Ashlar's look; switch the area off under *Appearance* to see the pack's version
instead. Chat, signs, books, boss bars and scoreboards always use the game's font.

**Icons and fonts** are generated from `tools/icons.txt` and the originals in `tools/fonts`. The
default typeface is a pixel font with cuts for several heights; for every GUI scale the build picks the
one whose pixels cover whole screen pixels, so text is always sharp:

```bash
python3 tools/build_icons.py
```

```bash
python3 tools/build_fonts.py
```

## Licence

Code and icons: [MIT](LICENSE). The bundled typefaces are
[Jersey](https://github.com/scfried/soft-type-jersey) and [Rubik](https://github.com/googlefonts/rubik),
both under the SIL Open Font License. Ashlar is not affiliated with Mojang or Microsoft.
