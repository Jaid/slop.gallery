# blob-rock

Generate a seeded rock as an indexed triangle mesh, a compound collider or both. No renderer or physics engine required.

```ts
import BlobRock from 'blob-rock'

const rock = new BlobRock({seed: 42, preset: 'crag', length: 0.18})
const mesh = rock.getMesh({budget: 2048})
const collider = rock.getCollider()
```

The ESM module waits for Meshoptimizer’s WebAssembly once during import. Construction and both methods are synchronous. For expensive meshes, run them in a worker. You can transfer the three mesh buffers without detaching anything the rock needs to produce another mesh.

## Shape

`seed` is a number, string or `Uint8Array`. Use `id` (a number, string or sequence of either) for independent rocks from the same seed. The same settings always give the same rock, even when called without a seed.

`length` sets the longest side of the measured bounding box in your units, default 1. The bottom rests at y = 0. The bounding box is centered on x and z. `rock.size` is `[width, height, depth]` and `rock.volume` estimates the volume of the fused solid in cubic units, counting overlaps only once. The mesh approximates these measurements, especially at small budgets.

Choose a `preset` and override any of its controls. `blobs` is an integer from 1 to 16 including the core. The other controls are percentages from 0 to 100.

| Preset | `blobs` | `spread` | `fusion` | `noise` | `facets` | `flatten` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `meld` (default) | 8 | 81 | 50 | 55 | 44 | 26 |
| `river` | 5 | 42 | 92 | 23 | 15 | 69 |
| `crag` | 11 | 71 | 44 | 78 | 89 | 14 |
| `colony` | 14 | 99 | 24 | 26 | 0 | 21 |

`spread` moves the blobs outward, `fusion` fills their seams, `noise` distorts each blob and weathers the joined surface, `facets` presses fracture planes into the stone and `flatten` compresses it vertically. Import `{presets}` from `blob-rock/presets` if you only need the settings without the generator.

## Mesh

`rock.getMesh({budget})` returns `positions` and `normals` as packed XYZ `Float32Array`s and `indices` as a `Uint16Array` or `Uint32Array` as needed. Each consecutive triple of indices forms an outward-facing triangle.

`budget` is a maximum triangle count, default 2048. A closed mesh needs at least four triangles. If a budget cannot be met without breaking the surface, generation throws a `RangeError`. Large budgets trigger finer sampling around the surface, up to 256 samples per original grid span. The rock keeps its original coordinate frame, volume and collider at every detail level.

## Collider

`rock.getCollider()` returns `{shapes, centerOfMass}`. Each surviving blob contributes a rounded box measured in its own axes after cutting, independently of the triangle mesh. Each box has a `position`, `rotation` (XYZ Euler angles in radians), `size` (full extents including the rounded `border`) and relative `weight`. Divide each weight by the sum of all weights to distribute a chosen body mass.

Optional `clearance` raises the lower limit of the boxes to leave space for separate ground contacts. `minimumThickness` skips slivers thinner than this in any direction. Both use the same units as `length` and default to zero. If neither a partial nor a whole blob survives, the method throws a `RangeError`.
