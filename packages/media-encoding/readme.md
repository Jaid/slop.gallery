# media-encoding

## films

`media-encoding/film` takes ordered RGBA8 frames or individual PNGs in Bun. The extension selects one of three encodings:

- `.jxl` – looping lossless JPEG XL, effort 6. The APNG pipe rounds cumulative timestamps to milliseconds so durations don’t drift. Transparent films retain even the RGB bytes of invisible pixels.
- `.avif` – looping lossy AVIF. SVT-AV1 encodes color at CRF 40 and preset 3 by default. For transparent films, libaom encodes a separate full-range monochrome coverage track at CRF 20 or better.
- `.webm` – AV1 video, CRF 30 and preset 5 by default. Transparent films composite over black because browsers ignore AV1 alpha in WebM.

`finish` takes an optional recording of interleaved float samples and writes Opus at 48 kHz inside WebM or in a neighboring `.opus` file for animated images. Without a recording, the film is silent.

```typescript
import {filmSettings, FrameSink} from 'media-encoding/film'

await using sink = new FrameSink({
  ...filmSettings('out/loop.avif', {fps: 60, crf: 25}),
  width: 512,
  height: 512,
  transparent: true,
  frameCount: 120
})
for (let index = 0; index < 120; index++) {
  await sink.write(await renderRgba(index))
}
const result = await sink.finish()
```

Pass `input: 'png'` for PNG bytes instead of tightly packed RGBA8. Call `sink.setSource({width, height})` before writing if the canvas renders at a larger size. FFmpeg downsamples in linear light. The sink stages the film beside its destination and publishes it only after successful encoding. Use `await using` to clean up incomplete takes.

`filmSettings` accepts numbers and CLI strings. `codecOptions` and `codecHelp` describe the shared AV1 switches `--crf`, `--preset`, `--fast-decode` and `--keyframe-interval`. FFmpeg and, for JPEG XL, `cjxl` must be on `PATH`.

## settings only

The main `media-encoding` entry point has no dependencies on Bun or the film encoder.

- `av1Crf`, `av1Preset` and `av1SvtParams` – default SVT-AV1 video settings.
- `av1ColorFilter` – converts display-encoded sRGB to full-range BT.709 YUV without another gamma transfer. AVIF and WebM share this filter.
- `lossyJxlOptions(distance, effort)` – `cjxl` arguments for still images, defaulting to distance 1 and effort 10 with invisible pixels dropped. These are independent of the lossless film settings.
