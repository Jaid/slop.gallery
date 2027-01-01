# Lodge carpets

Five designs for the carpet in front of the Lodge’s fire. `?carpet=<id>` lays any of them, like `?room=lodge&carpet=heriz`; without it, or with an id no carpet has, the first one lies there. Only the one on the floor downloads.

| id | carpet |
| --- | --- |
| `lozenge` | the original kilim with its border and latches repaired, still a box of 12 triangles |
| `heirloom` | the same drawing and dyes, tapestry-woven in steps, faded in bands and worn, with a knotted fringe |
| `heriz` | a hand-knotted village carpet with a deep pile that leans, shines and gives way under the feet of the seats |
| `log-cabin` | a quilt of blanket wool in the log cabin pattern, its padded strips laid like the logs of the walls |
| `trail-map` | a hiking map in layers of tufted wool, cut along the contours of a mountain by a lake |

Every carpet lives in a folder of its own with its class, which extends `base/LodgeCarpet.ts` and only builds its geometry and its material once the Lodge mounts. `lib` holds what several share: the dyes, the noise their wool is spun from (`Spool.ts`), charts with a texel per knot (`Chart.ts`), cut pile (`pile.ts`) and a cloth with a rolled edge and fringe (`ClothGeometry.ts`).

A carpet’s geometry stands on the boards at y = 0 around the middle of the carpet, with +z toward the fire. The sofa covers the strip along −z and the armchairs its two corners by the fire, so whatever matters in a design belongs in between. None of them collides: the floor under it does.

To add a carpet, give it a folder, add its id to `lib/carpetIds.ts` and its class to `index.ts`. The first id is the one that lies there by default.
