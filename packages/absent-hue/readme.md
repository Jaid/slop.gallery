# absent-hue

Finds the hue a picture lacks: the one farthest round the hue circle from every hue it shows much of, for a light, an outline or a highlight that stands apart from the picture. Along the way, it finds the hue the picture shows most.

```typescript
import HueCounter from 'absent-hue'

const hues = new HueCounter

const {absent, dominant} = await hues.count(image) ?? {}
```

Every pixel counts toward its hue in Oklab by how colorful it is, its chroma past that of grays, and how opaque, shared between the nearest two of 72 bins round the circle. Blurred by a Gaussian 12° wide, the counts peak at the dominant hue; blurred by one 45° wide, they dip lowest at the absent hue. That is the hue farthest from everything the picture shows much of, not merely the one opposite its dominant hue: a picture of blue and orange, which lie nearly opposite each other, lacks the greens between them. Both peaks are placed between the bins by a parabola. A dull color has to cover much more of the picture than a vivid one to weigh as much. A picture without color to speak of, like a gray one, a faint sepia or a gray one with a speck of red, has no hues and gives `undefined`.

The hues are degrees round Oklab’s hue circle, which OkHSL, OkHSV and OkLCh share, so they make a color right away, like `okhsl`’s `hsl.integer(absent, 100, 70)`.

`count()` takes anything `createImageBitmap()` does, like a canvas, an `<img>`, an `ImageBitmap`, `ImageData` or a `Blob`, and counts a copy `size` pixels along its longer side (64), which is plenty for the hues and counts in well under a millisecond. The browser scales the copy where the picture tells its size, like a canvas or an image, otherwise the worker scales it once decoded, like a `Blob`. The worker reads the pixels back and counts them: reading back a picture the GPU holds, like a canvas a texture was uploaded from, waits for the GPU to finish everything it was given, for up to a frame, which the page would stall for. The worker starts with the first picture and counts one after another. `count()` takes an AbortSignal as `signal`, and `dispose()` stops the worker.

There are no dependencies.

## Options

```typescript
await hues.count(image, {options: {absentSpread: 60}})
```

| Option | Default | Description |
| --- | --- | --- |
| `absentSpread` | 45 | how far every hue the picture shows keeps others away, in degrees, as the standard deviation of a Gaussian round the circle: the absent hue is the one they leave the most room round; spread much farther, it comes to lie opposite the strongest hue, however near another one the picture shows |
| `dominantSpread` | 12 | how far a hue the picture shows spreads over its neighbors, likewise: the dominant hue is the middle of the most colorful band about that wide |
| `grayChroma` | 0.03 | how colorful a pixel must be, as its chroma in Oklab, before its hue counts, so that grays and the noise in them stay out |
| `colorfulness` | 0.004 | how colorful the picture must be at least, as the chroma its pixels have past `grayChroma`, on average over all of them, for it to have hues |

`hueDefaults` has them by their keys.

## On any thread

```typescript
import {huesOf} from 'absent-hue'

const hues = huesOf(context.getImageData(0, 0, width, height))
```

`huesOf(pixels, options)` counts pixels like `ImageData` has them, row by row, red, green, blue and alpha, a byte each in sRGB, on the thread it runs on, so also in a worker of one’s own or in Bun. It takes a picture at whatever size it is.

## Testing

`bun test ./test` tests the counting. Testing the worker needs a browser: `BROWSER_URL=http://127.0.0.1:9222` attaches to a running Chromium’s DevTools, `BROWSER=/path/to/chromium` launches one, and `ABSENT_HUE_TEST_HOST` names the test server for a browser on another machine.
