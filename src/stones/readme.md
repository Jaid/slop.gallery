# Stones

The Salon’s sculpture and its socket are cut from the same stone. Use `?room=salon&stone=lapis&sculpture=antiphon` to see a particular combination; `?stone=<id>` works with either sculpture.

| `stone` | What the cut reveals |
| --- | --- |
| `sawn` | A chalk-white carving blank with open grain and the sweeps of the quarry saw. |
| `statuario` | Translucent white Carrara marble, thinly veined and satin-rubbed. |
| `porphyry` | Polished imperial red porphyry strewn with pink feldspar. |
| `larvikite` | Norwegian monzonite whose feldspar flashes blue as the eye moves. |
| `weser` | Matte red Weser sandstone with sloping beds of river sand. |
| `verdantique` | Polished breccia of green serpentine veined with calcite. |
| `alabaster` | Honey-banded, deeply translucent Volterra alabaster. |
| `estremoz` | The shell-pink marble of Estremoz, satin-rubbed. |
| `lapis` | Ultramarine lazurite with cloudy lenses of calcite and little brass-colored facets of pyrite. Only the pyrite is metallic. |
| `malachite` | Shells of bottle green and silk green. Cuts through the lobes make bull’s-eyes; between them the bands meet in scallops. |
| `paesina` | Pietra paesina, the Florentine landscape limestone. Ocher beds and sepia tide marks step up and down across pale fault blocks. |
| `petoskey` | Polished fossil coral. Crosscuts expose dark eyes with radial ribs inside pale polygonal walls; lengthwise cuts expose the floors of the tubes. |
| `basalt` | A charcoal basalt pitted where the cut opens old gas bubbles. Looking into a pit reveals the far wall, sometimes lined with iron oxide. |

Every stone is mapped in the meters of its geometry (`positionGeometry`), so the pattern runs unbroken around edges and chips and moves with the sculpture. Fine features fade to their average before they can crawl. The socket builds the material and hands the same instance to the sculpture.

The environment seed rolls the stone (`salonStoneId` in `src/lib/gallery/salonStone.ts`) independently of the sculpture. Seed zero always picks the first stone, `sawn`, unless `?stone` names another. `lib/stoneIds.ts` lists the ids so the query parser doesn’t need to load the shaders. `index.ts` holds the corresponding classes, unbuilt, with `createStone(id)` to build one.

To add a stone, give it a folder `src/stones/<id>` with its material class `<Id>StoneMaterial.ts` and whatever only it needs. `lib` holds what several stones share. Append the id to `stoneIds` and the class to `stones` in `index.ts` in the same order. Expanding the pool can change nonzero seeds’ picks.
