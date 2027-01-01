# gt7-tone-mapping

The tone mapping of Gran Turismo 7 for Three.js’ WebGPU renderer, ported to TSL from the [sample implementation](https://blog.selfshadow.com/publications/s2025-shading-course/pdi/supplemental/gt7_tone_mapping.cpp) Polyphony Digital published at Siggraph 2025.

```typescript
import registerGt7ToneMapping, {Gt7ToneMapping} from 'gt7-tone-mapping'

registerGt7ToneMapping(renderer)
renderer.toneMapping = Gt7ToneMapping
```

`Gt7ToneMapping` is three’s `CustomToneMapping`, so a renderer takes no other tone mapping of one’s own beside it. `gt7ToneMapping(color, exposure)` is the TSL function alone.

Colors up to about 0.4 pass nearly as they are, so textures look like their files, and lights keep their hue while they brighten: fire stays golden instead of turning pink or pale. A 1 shows at 0.84 and everything from about 1.5 on as the brightest the screen has, sooner than ACES Filmic, which still tells a 2 from a 4.

It implements the SDR mode with ICtCp as its color space. The sample also maps to HDR screens of a known peak brightness, which is not ported.

## Tests

`bun run test` compares the shader with the results of the C++ sample on a GPU if `BROWSER` names a Chromium executable with WebGPU.
