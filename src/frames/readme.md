# Frames

A frame (`base/PortraitFrame.ts`) is a kind of frame works hang in: its moulding swept round the work, its ornaments and its materials, built for any size of work. Every frame lives in a folder of its own, `src/frames/<id>`, with whatever only it needs, like the Ossuary’s `skull.ts`, and `index.ts` holds one of each by its id. `lib/frameParameter.ts` lists the ids, so `?frame` and the types know them without loading any frame.

Rooms and fusion ingredients name their frames in `frame`. In the default environment (`?seed=0`), `pickFrame` takes the first frame in the sampler. Other seeds draw one per work in a room and once per game for an ingredient. Samplers can overlap, and frames outside every sampler remain available through `?frame`.

`lib` holds what frames share: `FrameProfile.ts` (the moulding’s cross-section), `frameGeometry.ts` (sweeping it round the work, placing ornaments), `ornaments.ts`, `frameBack.ts` and `materials`, the materials frames are made of with their shader helpers, lit like `frameStudio.ts`.

Every frame stays within 8192 triangles at every size in fast and heavy graphics and within 32 768 in cinematic graphics (`GraphicsProfile.frameTriangles`, which `createGeometry` takes), and reaches at most 15 cm out past its work, its back 9.5 cm behind the work’s middle, which the tests check for each. A frame lays its ornaments out by the fast and heavy budget in every mode, so cinematic graphics only cut them finer and never add or move one: the golden frames multiply their pieces by `frameDetail`, and those repeating ornaments along their members take the finest detail the triangles left allow.

Carvings that only some pieces of a frame carry go through `carvingByPiece`, a shader branch that works out only the carving of the piece a pixel lies on, where a `select` would work out every one of them everywhere.

Louis XIV shell uses the same 1058-triangle mesh and crackle-free gilt in every graphics mode. Where screen-space reflections are enabled, only gold with roughness ≤ 0.25 traces a ray (`burnishedReflections`, which the golden frames take too); rougher leaf still reflects the frame’s studio environment.

To add a frame, give it a folder with its class `<Id>Frame.ts`, add its id to `frameIds` and the frame to `index.ts`. Name it in a room’s or an ingredient’s `frame` to include it in that sampler.

## Three gold finishes

| Frame | Design | In the Gallery |
| --- | --- | --- |
| `harvest` | Warm gold leaf, pearl beading and sculpted wheat sheaves tied over the miters. | Lobby |
| `kingfisher` | Gold rails around a sunken turquoise and cobalt cloisonné band with octagonal rosette plaques. | Vesper |
| `prism` | Champagne gold cut into alternating diagonal facets, capped at the corners. | Salon |

These are additional choices when rolling a nonzero environment seed. To compare them on the same painting, open `?room=studio&frame=harvest`, `?room=studio&frame=kingfisher` or `?room=studio&frame=prism`.
