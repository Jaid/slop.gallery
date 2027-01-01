# Lobby walls

Open `?spawn=lobby-wall&lobby_wall=iris&seed=0&graphics=heavy&portraits=0&frozen_time=0` to look at the west wall from the position in #418. Change `lobby_wall` and reload to compare. Drop `portraits=0` to see the hang, `frozen_time=0` to let the world run and `spawn=lobby-wall` to start at the regular entrance.

| `lobby_wall` | Treatment |
| --- | --- |
| `sieve` (default) | Same bookmatched cipollino. Skip a noise sample only once its contribution has faded to zero. Walk up to the wall to see the finer grains come back. |
| `verdello` | The same cuts, with ribbons of mica, iron staining, a higher polish and rounded brass wires returning around the casings. |
| `cosmati` | Honey onyx and a braid of ivory around stars in porphyry and lapis. Look at a crossing on the lower course. |
| `iris` | A water garden in copper and opalescent glass. The pendant motif fans out from the spokes of the rose window. |
| `pelagic` | An aquarium behind the pictures. Walk along it to see the three shoals shift against one another. Try `weather=night`. |

For matching WebGPU captures after `bun run build`:

```sh
for wall in sieve verdello cosmati iris pelagic; do
  bun scripts/snap.ts --room lobby --bookmark lobby-wall --lobby_wall "$wall" --graphics heavy --seed 0 --portraits 0 --height 1080 --name "$wall"
done
```

`ArchitectureMaterials` creates one selected finish for all six ground-floor sections and the north lunette. Keep the balcony picture walls and south lunette in celadon plaster. The verde antico trim is separate: other rooms borrow it even when the Lobby itself is out of reach. All relief is in the material, not the collision or picture planes.

The first two finishes need no pixel fields. The other three borrow the Antechamber’s mineral grain. Iris additionally draws one 1024×2048 glass panel and Pelagic packs one 512×1024 jellyfish into four masks. The pixel worker only makes requested fields. The page owns their textures and mip chains.
