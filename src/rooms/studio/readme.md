# Studio finishes

The Studio rolls its own wall and floor finishes independently. Seed 0 keeps the Cell’s damask and varnished floor; other seeds may roll any entry in `finishes.ts`. With `?room=studio&development`, press G to open world tuning and select **Finishes → Walls**, or call `set_world_tuning` with `{values: {studio: {walls: 'zellige'}}}`. The selected material loads when picked and can be changed live. These are Studio choices, not assignments to the Gallery’s rooms.

Five finishes made for the Studio are also available alongside those borrowed from existing rooms:

| ID | Finish |
| --- | --- |
| `zellige` | Sea-green glazed tiles with hand-cut edges, recessed lime grout and individual tilted faces, 12 cm per tile. |
| `grasscloth` | Straw-colored woven wallcovering in 90 cm sheets, with horizontal fibers, a fine warp and subtle sheet-to-sheet color. |
| `fluted-walnut` | Oiled walnut with 7.5 cm rounded vertical flutes, wandering grain and dark valleys. |
| `rammed-earth` | Warm compacted earth in 16 cm lifts, with irregular strata, sand and small aggregate. |
| `patinated-copper` | Copper sheets with a matte verdigris patina, worn folds and fine surface grain. |

Their procedural detail is measured in world meters, needs no UVs and follows each upright face or the ceiling’s plan. Fine features fade before they become smaller than the pixel footprint. The finish owns its material; replacing it releases the old one. The plain Studio baseboard remains beneath these five walls.
