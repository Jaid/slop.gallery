# wireframe-mask

Draws any picture as the triangle mesh a modeler would build of it: an 8-bit mask, 0 for nothing and 255 for full light, to tint and glow as a placeholder or preview of the picture. Vertices are traced along the picture’s edges, the rest spread as a centroidal Voronoi tessellation that is fine near detail and coarse where the picture is plain, and their Delaunay triangulation is drawn with a dot on every vertex. Lines that run along an edge shine fully, the rest of the mesh dimmer, so the subject shows through the mesh.

A WebAssembly module written in Rust draws it, in workers, as a picture 1024 pixels square takes about 100–150 ms.

```typescript
import WireframePool from 'wireframe-mask'

const wireframes = new WireframePool

const {data, width, height} = await wireframes.draw(image, {size: 1024})
```

`draw()` takes anything `createImageBitmap()` does, like an `<img>`, a canvas, an `ImageBitmap` or a `Blob`, which it scales to `size` pixels along its longer side (1024), or pixels like `ImageData`, which it draws at their own size. The mask is as large as the picture it drew, a byte per pixel, row by row from the top. A transparent picture fades its mask out where it is transparent. The same picture always gives the same mask.

The pool starts its workers right away, each loading the module and warming it on a small test card: V8 runs a long call into WebAssembly in the tier it began in, so a fresh module would draw its first picture two to four times as slow. It takes `{workers}` (half the cores, up to 4); `draw()` takes an AbortSignal as `signal`, and `dispose()` stops the workers. A worker keeps the memory its largest picture took, about 50 mb for one 1024 pixels square, as the memory of a WebAssembly module never shrinks.

## Options

```typescript
await wireframes.draw(image, {options: {spacing: 14, mesh: 0.3}})
```

| Option | Default | Description |
| --- | --- | --- |
| `spacing` | 9 | the shortest edge of the mesh, in pixels at 1024 |
| `range` | 5 | how many times longer the edges grow where the picture is plain |
| `focus` | 1 | how sharply the fine mesh gathers on detail |
| `relax` | 10 | Lloyd iterations evening out the triangles |
| `trace` | 9 | how far apart the vertices traced along edges are, in pixels at 1024, 0 for none |
| `width` | 1.5 | the width of the lines, in pixels at 1024 |
| `vertices` | 1.8 | the radius of the vertices’ dots, in pixels at 1024, 0 for none |
| `mesh` | 0.45 | the brightness of lines away from edges, 0 to 1 |

Every length is given for a picture 1024 pixels along its longer side and scales with the picture, so a mask looks the same at any size, only finer. `wireframeParameters` lists them with labels, descriptions and sensible ranges for controls, `wireframeDefaults` by their keys.

## Three.js

```typescript
import {wireframeNode} from 'wireframe-mask/three'

const wireframe = wireframeNode(wireframes.draw(image))
material.colorNode = tint.mul(wireframe.node.r)
```

`wireframeNode(mask)` makes a texture node of a mask or of the promise of one: a single dark texel at first, then the mask, swapped in, so that the material keeps the pipeline it compiled. `ready` resolves once the mask shows, with false if the node was disposed first, and rejects if the mask failed. `dispose()` frees its textures. `maskTexture(mask)` makes the texture alone: one channel with mipmaps, its rows turned to run bottom up as a texture’s v does.

## On one thread

`WireframeModule` draws on the thread it is loaded on, in workers of one’s own or in Bun:

```typescript
import {WireframeModule} from 'wireframe-mask'

const module = await WireframeModule.load()
const mask = module.draw({data, width, height})
```

`load()` fetches `wireframe_mask.wasm` beside the module by default, which bundlers like Vite emit as an asset, or takes the module’s bytes or a response.

## Building

The built module, `src/wireframe_mask.wasm`, is part of the package, so using it needs no Rust. `crate` holds its source, with one dependency, [delaunator](https://crates.io/crates/delaunator). `bun run build:wasm` builds it anew with SIMD, which needs Rust with the `wasm32-unknown-unknown` target and Binaryen’s `wasm-opt`; `cargo test` in `crate` runs its own tests, `cargo test --release --test profile -- --ignored --nocapture` times its stages natively.

WebAssembly has no instructions for `cbrt` or `powf`, so the standard library calls software implementations, tens of nanoseconds each: the per-pixel paths use tables and a cube root from the float’s bits instead.
