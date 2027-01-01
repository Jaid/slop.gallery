# Sienna walls

Five proposals for what covers the eight walls of the Sienna and its vestibule. `?sienna_wall=<id>` puts one of them up. Without it, or with an id none of them has, the room keeps its original `DamaskWallpaperMaterial`, which the Cell and the Studio use as well.

| `?sienna_wall=` | Brief | What it is |
| --- | --- | --- |
| `tuned` | fix and optimize | The same damask, read from one die instead of drawn anew in every pixel. Far walls keep their print, close edges stay crisp and the print meets its mirror image in every corner. |
| `lampas` | conservative remaster | The same crimson, gold and pomegranate, redrawn and woven: gilt strips bound down on silk satin, with florets in the ground’s own color. |
| `velvet` | substantial upgrade | Voided velvet on bare satin, an ogee net round thistles, corded with gold loops and edged with a galloon. |
| `cordovan` | radical redesign | Gilt leather that grows the garden of the room’s carpet on indigo, in a band of jade nailed with brass. |
| `strata` | reimagination | No pattern at all: the room cut out of the hill its pigment is dug from, its faults healed in gold. |

Try them with `?room=sienna&seed=0&graphics=heavy&sienna_wall=velvet`, or `?spawn=sienna-overview` for the view from above. The scripts take the same parameter, like `bun scripts/snap.ts --bookmark sienna-overview --sienna_wall strata`.

## How they are built

- `wallIds.ts` lists the ids, so the URL parameter (`forcedWall.ts`) knows them without loading a shader. `index.ts` holds the class of each, unbuilt. `ArchitectureMaterials` builds the one in use, the first time a wall asks for it.
- `wallLayout.ts` tells a pixel where it is on its wall: how far from the corners, the chair rail, the cornice and the casing of the arch, and which way the nearest of them runs. Every wall hands in its own measures by the name of its mesh, so one material covers all of them.
- `field.ts` holds the measures the workers fit their dies to. They are plain numbers, as a worker importing the room would load Three.js with it. `test/unit/sienna-walls.test.ts` checks them against the room.
- The drawings are dies: a worker draws the repeat once (`pixelFields`) and the shader reads it. `ornament/Stencil.ts` cuts shapes out of a sheet with Canvas 2D paths, `ornament/distanceField.ts` turns them into distances to their edges and `ornament/stampCoverage.ts` turns those into coverage at any distance. The leather paints with `Flora`, the same hand that draws the carpet.
- All of them share the Vesper’s `limeAndLeaf` field for their grain and keep out of the screen-space reflections, which would mirror the frames hung on them.

## Pitfalls

- A repeat has to fit a whole number of times from the middle of a main wall to its corner, and an even number of times for the vestibule, whose walls are half as wide. Otherwise corners no longer mirror.
- In this version of Three.js, `x.step(edge)` is 1 above the edge. For “below”, use `float(x.lessThan(edge))`.
- The arches’ casings stand 16 cm out of the wall, so from close by they hide what runs along them.

## Choosing one

Return its class from `siennaWall` in `ArchitectureMaterials`, then delete the other folders, their lines in `pixelFields/makers.ts`, `wallIds.ts`, `forcedWall.ts` and the `sienna_wall` reader in `queryOverrides.ts`. `ornament` and `wallLayout.ts` stay for whichever still uses them.
