# Stones

The Salon’s sculpture and its socket are cut from the same kind of stone. The environment seed rolls it independently of the sculpture (`salonStoneId` in `src/lib/gallery/salonStone.ts`). Seed 0 still uses `sawn`. Use `?room=salon&stone=lapis-lazuli&sculpture=antiphon` to choose a stone and work directly.

| `stone` ID | Appearance |
| --- | --- |
| `sawn` | A chalk-white carving blank with the sweeps of the quarry saw. |
| `statuario` | White Carrara marble with soft gray veins and a satin finish. |
| `porphyry` | Polished imperial red porphyry strewn with pink feldspar. |
| `larvikite` | A dark Norwegian monzonite whose feldspar flashes blue. |
| `weser` | Matte red Weser sandstone with cross-bedded laminae. |
| `verdantique` | Polished breccia of green serpentine veined with calcite. |
| `alabaster` | Honey-banded, translucent Volterra alabaster. |
| `estremoz` | Shell-pink marble with broad salmon clouds. |
| `lapis-lazuli` | Deep ultramarine mottled with calcite and clusters of brassy pyrite. |
| `tiger-iron` | Folded hematite and jasper with quartz beds that catch bands of golden light as you move. |
| `orthoceras` | Charcoal limestone cut through beds of chambered fossil shells. |
| `paesina` | Florentine picture limestone with rust-colored fronts stepped across steep faults. Best seen on `block`. |
| `nephrite` | Cloudy celadon jade with a waxy sheen and soft scattering. |

Every stone is mapped in the meters of its geometry (`positionGeometry`), so details continue around edges and move with the sculpture. Fine features are filtered by the pixel footprint. The socket builds the material and hands the same instance to the sculpture.

To add a stone, create `src/stones/<id>/<Name>StoneMaterial.ts` and keep any helpers specific to that stone in its folder. Add the ID to the end of `lib/stoneIds.ts` and its class to `index.ts` in the same position; the separate list lets the URL parser validate IDs without loading shaders. The catalog holds unbuilt classes, and `createStone(id)` only constructs the selected material. Adding a stone changes the pool for nonzero seeds, so their stone picks can change.

Run `bun test test/unit/stones.test.ts` to check the catalog and its seed and URL selection. With WebGPU Chromium on `BROWSER`, run `bun run test:live:sculptures` to check the mounted materials and draw a frame with each stone.
