# Lobby walls

The finishes the Lobby’s ground floor can wear. `?lobby_wall=<id>` picks one for the page; without it, or with an id no finish has, the walls keep `cipollino`. Each finish is one class that is built twice, for the `slabs` and for the `trim` around them, and only the selected one is ever built.

| `?lobby_wall` | Class | What it is |
| --- | --- | --- |
| `cipollino` | `CipollinoMaterial` | the original bookmatched marble, all of it noise in space |
| `precut` | `PrecutCipollinoMaterial` | the same marble, with its finer noise read from small tiles |
| `onionskin` | `OnionskinCipollinoMaterial` | a remaster with thin skins of mica, spar below the polish and half-round brass |
| `reeded` | `ReededMarbleMaterial` | four-leaf panels between reeded pilasters |
| `fanlight` | `FanlightStuccoMaterial` | burnished stucco with the sunrise of the balcony’s railing |
| `tamped` | `TampedEarthMaterial` | rammed earth from peat to chalk |

## Reach

The slabs cover the six ground-floor walls and the north lunette around the rose window. The trim covers their baseboards, casings and cornices, the skirting and arches on the balcony, and the linings of openings in neighboring rooms, including the Antechamber’s halls (see `linings.ts` in `src/components/Architecture`). The balcony’s celadon picture walls and the south lunette belong to neither.

## Layout

- `order.ts` has the heights: dado, field and frieze, centered on the height the pictures hang at.
- `rhythm.ts` has the places along the walls: pilasters, rondels and suns. Every default picture hangs in the middle of a marble panel and clear of every sun, which `test/unit/lobby-walls.test.ts` checks against the room’s slots. Move a slot or a doorway and that test tells which pattern has to follow.
- `openings.ts` hands each mesh the measures of its own opening by the mesh’s name. Meshes it doesn’t know, like the lunette or trim lent to other rooms, have none.

All relief is in the normal, so pictures hang flat on every finish and no collider changes.

## Fields

`fractures`, `mica` and `gravel` are pixel fields: a worker computes them the first time a finish asks for one, and they live as long as the page. `cipollino.ts` still folds the marble with three layers of noise in space, which hides the repeat of the tiles. Take the derivatives for a texture from the whole wall, before it is folded into slabs or panels, or every joint shows a seam in the mip levels.

## Adding a finish

Extend `LobbyWallMaterial`, add the id to `lobbyWallIds.ts` and the class to `index.ts` in the same order. The first id is the default.
