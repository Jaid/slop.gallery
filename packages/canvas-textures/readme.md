# canvas-textures

Separate CPU-pixel and GPU-image pipelines for browser Canvas2D graphics. The core has no Three.js or React imports; optional adapters own external-image Three/WebGPU textures and manage their React lifecycle.

## Final texture in one pass

```ts
import renderCanvasTexture from 'canvas-textures/three'

const texture = renderCanvasTexture({
  width: 1024,
  height: 256,
  mipmaps: false,
  name: 'Entrance sign',
  draw(context) {
    context.fillStyle = '#122029'
    context.fillRect(0, 0, 1024, 256)
    context.fillStyle = '#fff3d9'
    context.font = '600 96px sans-serif'
    context.fillText('Welcome', 40, 160)
  },
})
// Attach to a material. The caller owns the texture.
// texture.dispose() when that material no longer needs it.
```

`resolution` (default 1) scales the backing canvas, for example 0.5 for a quarter of the pixels, while `draw` keeps using the logical `width`/`height` coordinates through a pre-scaled context. The transform stays on the texture’s context, so later partial redraws of a retained canvas (`texture.image as HTMLCanvasElement`) also use logical coordinates.

GPU rasters use an sRGB canvas without readback optimization. Drawing is synchronous. The returned ordinary Three texture owns that canvas until disposal, or until its first upload with `retain: false`, see [Releasing canvases](#releasing-canvases). No `getImageData()`, CPU pixel buffer, or `createImageBitmap(canvas)` snapshot is involved. Snapshotting a GPU-backed canvas can synchronously block on GPU work even though the API returns a promise.

Three's WebGPU backend uploads the canvas through `copyExternalImageToTexture()`, not the `DataTexture` / `writeTexture()` path. This is not a guarantee of zero-copy transport. `texture.dispose()` releases canvas storage exactly once. Do not reuse a disposed texture.

For synchronous textures held in React memoized resources, use an effect-replay-safe owner such as `useDisposable(texture)` from `disposable-lifetime/react`. A plain `useEffect(() => () => texture.dispose(), [texture])` destroys the still-mounted canvas during StrictMode effect replay. Prepared textures should use the hook below, which allocates each resource inside its effect and owns cleanup itself.

## Releasing canvases

A browser that paints 2D canvases on the GPU, like Chrome, keeps the pixels of each there for as long as anything holds the canvas. A texture made from one therefore takes up its memory twice, once as a texture and once as the canvas nobody looks at anymore: 10 mb for every 1600 × 1600 px.

```ts
const texture = renderCanvasTexture({
  width: 1600,
  height: 1600,
  retain: false,
  draw: context => context.drawImage(photo, 0, 0, 1600, 1600),
})
```

With `retain: false`, the canvas goes as soon as a renderer has uploaded it and made its mipmaps. `texture.image` is `{width, height}` from then on, so whatever goes by the size of the image keeps working. This is why the image is typed as nothing but a size.

Keep the default for a texture that

- is drawn on again, followed by `needsUpdate`,
- has its pixels read later, unless you can get them from where they came from,
- is shown by more than one renderer, as each uploads the image to a GPU device of its own. This includes a `clone()`, which shares the image.

A released texture that is asked for another upload stays as it is on the renderer that has it, is blank on any other and warns once.

## Fonts and asynchronous inputs

```ts
import {loadCanvasFonts} from 'canvas-textures'
import {prepareCanvasTexture} from 'canvas-textures/three'

const controller = new AbortController()
const texture = await prepareCanvasTexture({
  width: 1024,
  height: 256,
  mipmaps: false,
  prepare: () => loadCanvasFonts([{font: '600 96px main', text: 'Welcome'}]),
  draw(context) {
    context.font = '600 96px main'
    context.fillText('Welcome', 40, 160)
  },
}, controller.signal)

// null means cancelled. A returned texture belongs to the caller.
// A consumer cancelled after this promise resolved must also dispose its result.
```

`prepare(signal)` can return any typed input: decoded images, fonts, data, or a tuple of these. `draw(context, inputs)` receives that result. An optional `disposeInputs(inputs)` releases temporary decoded resources after the one final draw, including cancellation after preparation and draw failures. No canvas is allocated until preparation finishes; aborted preparations, including late rejections, return null. Other errors propagate. Synchronous drawing cannot be preempted by an abort signal. Cancellation after rasterization disposes the late canvas texture before returning null. Draw callbacks must not resize the surface or return asynchronous work.

`loadCanvasBitmaps(urls, signal)` decodes URL images without creating individual GPU textures; pair it with `disposeInputs: images => closeCanvasBitmaps(images.values())` when composing an atlas. `loadCanvasFonts()` waits only for the requested faces, not unrelated `document.fonts.ready` work. Each rejected font is reported through its optional second argument (default: a warning), then drawing can use Canvas2D's fallback font. It never schedules a later redraw. Choose missing-image behavior in your own loader. Release decoded ImageBitmaps in their owner's `finally` block.

## React ownership

```tsx
import {useMemo} from 'react'
import {loadCanvasFonts} from 'canvas-textures'
import useCanvasTexture from 'canvas-textures/react'

function Caption({text}: {text: string}) {
  const texture = useCanvasTexture(useMemo(() => ({
    width: 1024,
    height: 256,
    mipmaps: false,
    prepare: () => loadCanvasFonts([{font: '600 96px main', text}]),
    draw(context: CanvasRenderingContext2D) {
      context.font = '600 96px main'
      context.fillText(text, 40, 160)
    },
  }), [text]))
  return <mesh visible={Boolean(texture)}>
    <planeGeometry args={[4, 1]}/>
    <meshBasicNodeMaterial key={texture?.uuid ?? 'pending'} map={texture} transparent toneMapped={false}/>
  </mesh>
}
```

**Memoize the recipe.** Its identity is the effect key. The hook returns null until the final texture is ready; use a plain material/background or hide the decoration while loading. It aborts obsolete recipes, disposes late results, suppresses stale state updates, and owns disposal on replacement/unmount. StrictMode's initial effect replay cancels its first preparation before rasterization. Do not separately dispose the hook's texture. When a material can render before its map arrives, key it by texture identity (as above) or explicitly invalidate its shader when map presence changes. An optional `onError` handles non-cancellation failures; otherwise they are logged.

## Lower-level canvas and pixel ownership

```ts
import ReadbackCanvas from 'canvas-textures'
import {textureFromPixels} from 'canvas-textures/three'

const surface = new ReadbackCanvas(512, 512)
try {
  surface.context.fillRect(0, 0, 512, 512)
  const pixels = surface.read()
  const bump = textureFromPixels(pixels, {color: false})
  // Use bump and dispose it when no longer needed.
} finally {
  surface.dispose()
}
```

CPU algorithms remain independent: `ReadbackCanvas` requests `willReadFrequently: true` and exposes its canvas and context for multi-step algorithms. `read()` takes an owned snapshot without a redundant copy. `dispose()` releases canvas backing storage and is idempotent. `textureFromPixels()` accepts tightly packed RGBA8 data by reference; do not detach or repurpose it while the texture uses it.

## Texture policy

| Option | Default | Meaning |
| --- | --- | --- |
| `mipmaps` | `true` | Generate mipmaps and use trilinear minification. Set false explicitly for signage where the aliasing tradeoff is accepted. |
| `anisotropy` | `16` | Used with mipmaps; forced to 1 without them to match the linear-only sampler policy. |
| `color` | `true` | sRGB color pixels; false leaves bump/height data in NoColorSpace. |
| `name` | empty | Three texture label for diagnostics. |
| `retain` | `true` | Keep the canvas after its upload. Set false to free its pixels, which take up as much VRAM as the texture without its mipmaps. |

Orientation remains top-to-bottom canvas images with `flipY = true` for Three UVs; alpha remains unpremultiplied and preserved. Removing mipmaps reduces storage/generation work, but can cause distance/angle shimmering. The package does not choose a resolution on its own, cache final textures, schedule GPU uploads, move work to workers, or invent asset fallback policy. It currently uses HTMLCanvasElement and requires a browser document at raster time, not import time.

Run `bun test ./packages/canvas-textures/test` from the workspace root.
