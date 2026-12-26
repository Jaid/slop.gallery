# Frames

A frame (`base/PortraitFrame.ts`) is a kind of frame works hang in: its moulding swept round the work, its ornaments and its materials, built for any size of work. Every frame lives in a folder of its own, `src/frames/<id>`, with whatever only it needs, like the hourglass of Vanitas and its `leap.ts`, and `index.ts` holds one of each by its id. `lib/frameParameter.ts` lists the ids, so `?frame` and the types know them without loading any frame.

Rooms and fusion ingredients name their frames in `frame`. In the default environment (`?seed=0`), `pickFrame` takes the first frame in the sampler. Other seeds draw one per work in a room and once per game for an ingredient. Samplers can overlap, and frames outside every sampler remain available through `?frame`.

`lib` holds what frames share: `FrameProfile.ts` (the moulding’s cross-section), `frameGeometry.ts` (sweeping it round the work, placing ornaments), `loopSweep.ts` and `ringSweep.ts` (mouldings whose section changes on their way round, like the scalloped slab of Lebkuchen with its miters and the round corners of the Christmas sweater and the cookie plate), `ornaments.ts`, `bodies.ts` (closed bodies, their crisp edges and the numbers a shader tells their copies apart by), `shells.ts`, `cookies` (iced cookies, from the cutter to the icing, which `cookieplate` and `sheetpan` pick theirs from by id), `frameBack.ts` and `materials`, the materials frames are made of with their shader helpers, lit like `frameStudio.ts`. Gilding (`GiltMaterial`) and frame metals (`FrameMetalMaterial`) are finishes of the gallery’s shared metal (`metal-materials`) on `frameMetalGraph`, which polishes the moulding’s ridges and gathers grime in its hollows from its cavity attribute: without carving or a pattern of their own, all of them share one pipeline, whatever their leaf or metal. Frame wood (`FrameWoodMaterial`) is likewise a finish of the gallery’s shared wood (`wood-materials`) on a graph of the frame’s grain, its timbers from the package: it takes a whole finish, and without carving or shade of its own, every frame wood shares one pipeline.

Every frame stays within 8192 triangles at every size in Fast and Heavy graphics and within 524 288 in Cinematic (`GraphicsProfile.frameTriangles`, which `createGeometry` takes). It reaches at most 15 cm out past its work, its back 9.5 cm behind the work’s middle. A frame lays its ornaments out by the Fast and Heavy budget in every mode, so Cinematic only cuts them finer and never adds or moves one. `lib/frameBudget.ts` separates the ceiling from the useful detail: `frameDetail` doubles the sampling along each axis by default, while finer work like Marly’s shells asks for four times the samples. `ornamentBudget` applies the same limit to a run of ornaments choosing among meshes of known cost.

A frame spends its triangles only on what can show. `ornament`, which every ornament passes through, drops the triangles without area that a turned outline ending on its axis or a sheet closing to a tip would leave, and `assembleFrame` leaves out what of an ornament the moulding buries (`ProfileSolid.ts`): the sunk feet and edges that keep it from floating over the moulding and a back lying on the moulding’s face. A frame that fills its budget, like Candlewax with its drips, drops them itself with `unburied` before it counts what is left. The mouldings are taken to hide what they hold; one of glass would need its ornaments spared.

Carvings that only some pieces of a frame carry go through `carvingByPiece`, a shader branch that works out only the carving of the piece a pixel lies on, where a `select` would work out every one of them everywhere.

When a vertex shader moves an ornament, its buried edges can come into view. Maw’s teeth and Ossuary’s skulls use `joinFrame` to keep those faces. Tramp’s chip cuts instead change the swept section itself, with the original profile at the miters and flat normals on the facets.

A vertex shader that moves things as time goes by should take its `positionNode` from `moving` (`src/lib/materials/moving.ts`), which also tells where they were a frame ago. Without it, three compares a moved vertex with the geometry, so the temporal antialiasing looks for its history in the wrong place and the thing is never antialiased.

A carving about as fine as the pixels glitters forever under the temporal antialiasing, as three takes its normal from the difference between neighboring pixels, which every jitter changes. `acrossPixel` (`materials/carving.ts`) samples it all across the pixel instead and turns what the pixel can’t resolve into roughness; `antialiased` asks for it in the relief of `GiltMaterial` and in `FrameMetalMaterial`. It works the pattern out nine times, which is fine for distances and cells and too much for a stack of Perlin noises.

What a hand would draw on a frame, like the icing of `lib/cookies`, is painted into textures once instead of being worked out of distances for every pixel: its color, and next to it the slopes of its relief. Any detail then costs the same two lookups, and the mipmaps of slopes don’t glitter from afar. Painting takes the CPU about 20 ms a cookie, so a worker does it, the cookies bare and a loading item (`cookie-icing`) until it is done. A frame may take as many of them as it likes: more kinds only take longer to paint and more texture memory, about 0.9 MB each.

What an attribute numbers the pieces of a frame by, like `member`, can arrive in a pixel a hair under its whole number on Nvidia cards. Round it before a `floor`, a `mod`, a hash, a cell noise or a comparison for equality.

Where screen-space reflections are enabled, only gold with roughness ≤ 0.25 traces a ray (`burnishedReflections`); rougher leaf still reflects the frame’s studio environment.

To add a frame, give it a folder with its class `<Id>Frame.ts`, add its id to `frameIds` and the frame to `index.ts`. Name it in a room’s or an ingredient’s `frame` to include it in that sampler.

Eight ways to work gold, all of them to be seen in the Studio and three of them in the rooms they hang in:

| Preview | Room | Detail to look for |
| --- | --- | --- |
| `?room=studio&portraits=1&frame=ginkgo` | – | The pleated leaves curl clear of their bottle-green channel. Their veins fork twice on the way to the rim. |
| `?room=studio&portraits=1&frame=lancet` | Banquet | You can see the wall through the two lights and the quatrefoil in each gable of the retable. |
| `?room=studio&portraits=1&frame=ravenna` | – | Look along the gold-glass rail: individual chips catch the light and turn in rings to form stars at the miters. |
| `?room=studio&portraits=1&frame=smalti` | – | Peacock-blue hearts pick out the fans of gold smalti beneath raised star coins. |
| `?room=studio&portraits=1&frame=harvest` | – | Wheat sheaves rise from beaded gilt rails. |
| `?room=studio&portraits=1&frame=marly` | Lobby and Cell | One small scallop on each miter, its ribs still crisp from across the room. |
| `?room=studio&portraits=1&frame=prism` | – | Folded gold facets form diamonds where the rails meet. |
| `?room=studio&portraits=1&frame=versailles` | Vesper | Two mirrored Ls interlace under a crown at the top, and scrolls run over a hatched ground between the shells. |
