# Stones

A stone is a kind of carving stone, the material the Salon’s sculpture and its socket are cut from: `sawn` (a chalk-white carving blank with the sweeps of the quarry saw), `statuario` (the whitest Carrara marble, translucent and satin-rubbed), `porphyry` (imperial red porphyry strewn with pink feldspar, polished), `larvikite` (Norwegian monzonite whose feldspar flashes blue), `weser` (red, cross-bedded Weser sandstone, matte), `verdantique` (verd antique, a polished breccia of green serpentine veined with calcite), `alabaster` (Volterra alabaster, honey-banded and deeply translucent) and `estremoz` (the pink marble of Estremoz, satin-rubbed).

| ID | Material |
| --- | --- |
| `lapis` | Lapis lazuli: clouds of ultramarine, pale calcite seams and clusters of metallic pyrite grains. |
| `tigers-eye` | Golden tiger’s-eye: bent beds of fibrous quartz with a golden reflection that sweeps along them as you walk past. |
| `fossil-limestone` | Ammonoid limestone: warm charcoal stone cut through coiled shells, their calcite partitions and the sediment that filled them. |
| `iron-meteorite` | Etched iron meteorite: four families of iron-nickel plates expose different intersections on each cut face. |
| `orbicular-granite` | Orbicular granite: pale mineral mantles and dark biotite rings around pink feldspar nuclei. |

Every stone lives in a folder of its own, `src/stones/<id>`, with its material class `<Id>StoneMaterial.ts` and whatever only it needs, like the larvikite’s `SchillerLightingModel.ts`; `lib` holds what several share, like the Voronoi cells (`cells.ts`) the crystals and fragments pack in and the `TranslucentLightingModel` that lets light wrap past the terminator of the marbles and the alabaster. `index.ts` holds the class of each by its id, unbuilt, with `createStone(id)` to build one, and `lib/stoneIds.ts` lists the ids, so the URL parameter knows them without loading any shader.

Every stone is mapped in the meters of its geometry (`positionGeometry`), so a pattern lies in the block itself and runs on unbroken round every edge, chip and carved turn, and it moves with the sculpture when that is knocked about. Whatever gets too small for the pixels fades to its average before it can crawl.

The environment seed rolls the Salon’s stone (`salonStoneId` in `src/lib/gallery/salonStone.ts`) independently of its sculpture; the default seed cuts both from the first one, `sawn`, unless `?stone=<id>` names one (`lib/forcedStone.ts`), like `?room=salon&stone=tigers-eye&sculpture=antiphon`. The socket builds the material and hands the same instance to the sculpture.

To add a stone, give it a folder with its class, add its id to the end of `stoneIds` and its class to `index.ts`; a larger pool can change which stone nonzero seeds roll, but seed zero still uses the first entry.
