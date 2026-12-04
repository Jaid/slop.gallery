# Stones

The Salon’s sculpture and its socket are cut from the same stone. Preview a cut with `?room=salon&sculpture=antiphon&stone=<id>`.

| ID | Stone |
| --- | --- |
| `sawn` | Chalk-white carving blank marked by the sweeps of the quarry saw. |
| `statuario` | White Carrara marble, translucent and satin-rubbed. |
| `porphyry` | Polished imperial red porphyry strewn with pink feldspar. |
| `larvikite` | Norwegian monzonite whose feldspar flashes blue. |
| `weser` | Red, cross-bedded Weser sandstone with a matte finish. |
| `verdantique` | Verd antique, a polished breccia of green serpentine veined with calcite. |
| `alabaster` | Volterra alabaster, honey-banded and deeply translucent. |
| `estremoz` | The pink marble of Estremoz, satin-rubbed. |
| `lapis` | Ultramarine lapis lazuli with white calcite pockets and brass-bright pyrite. |
| `malachite` | Nested green growth bands that open into eyes or long scalloped ribbons depending on the cut. |
| `obsidian` | Snowflake obsidian: pale sprays of cristobalite in smoky black volcanic glass. |
| `paesina` | Florentine ruin stone: faults cut ocher beds into small landscapes in gray limestone. |
| `orthoceratite` | Öland red limestone with straight-shelled nautiloids. Slices across a shell reveal rings; cuts along it reveal a row of chambers. |

Every stone lives in a folder of its own, `src/stones/<id>`, with its material class `<Id>StoneMaterial.ts` and whatever only it needs, like the larvikite’s `SchillerLightingModel.ts`; `lib` holds what several share, like the Voronoi cells (`cells.ts`) the crystals and fragments pack in and the `TranslucentLightingModel` that lets light wrap past the terminator of the marbles and the alabaster. `index.ts` holds the class of each by its id, unbuilt, with `createStone(id)` to build one, and `lib/stoneIds.ts` lists the ids, so the URL parameter knows them without loading any shader.

Every stone is mapped in the meters of its geometry (`positionGeometry`), so a pattern lies in the block itself and runs on unbroken round every edge, chip and carved turn, and it moves with the sculpture when that is knocked about. Whatever gets too small for the pixels fades to its average before it can crawl.

The environment seed rolls the Salon’s stone (`salonStoneId` in `src/lib/gallery/salonStone.ts`) independently of its sculpture; the default seed cuts both from the first one, `sawn`, unless `?stone=<id>` names one (`lib/forcedStone.ts`). The socket builds the material and hands the same instance to the sculpture.

To add a stone, give it a folder with its class, add its id to the end of `stoneIds` and its class to `index.ts`. Keep existing entries in order. Growing the pool can change nonzero seeds’ picks, but not the seed-zero default.
