# Frames

A frame (`base/PortraitFrame.ts`) is a kind of frame works hang in: its moulding swept round the work, its ornaments and its materials, built for any size of work. Every frame lives in a folder of its own, `src/frames/<id>`, with whatever only it needs, like the Ossuary’s `skull.ts`, and `index.ts` holds one of each by its id. `lib/frameParameter.ts` lists the ids, so `?frame` and the types know them without loading any frame.

Rooms and fusion ingredients name their frames in `frame`. In the default environment (`?seed=0`), `pickFrame` takes the first frame in the sampler. Other seeds draw one per work in a room and once per game for an ingredient. Samplers can overlap, and frames outside every sampler remain available through `?frame`.

`lib` holds what frames share: `FrameProfile.ts` (the moulding’s cross-section), `frameGeometry.ts` (sweeping it round the work, placing ornaments), `ornaments.ts`, `frameBack.ts` and `materials`, the materials frames are made of with their shader helpers, lit like `frameStudio.ts`.

Every frame stays within 8192 triangles at every size in fast and heavy graphics and within 524 288, 64 times as many, in cinematic graphics (`GraphicsProfile.frameTriangles`, which `createGeometry` takes), and reaches at most 15 cm out past its work, its back 9.5 cm behind the work’s middle, which the tests check for each. A frame lays its ornaments out by the fast and heavy budget in every mode, so cinematic graphics only cut them finer and never add or move one: frames multiply the pieces of their curved ornaments by `frameDetail`, at most `maximumFrameDetail` (4) along each direction, so cinematic graphics take up to 16 times the triangles rather than all 64, and those repeating ornaments along their members take the finest detail the triangles left allow. Fast and heavy graphics are the budget to design for: a mesh that looks faceted there, like a sphere of a dozen sides or a profile arc turning more than about 11° a step, is worth the triangles.

A frame spends its triangles only on what can show. `ornament`, which every ornament passes through, drops the triangles without area that a turned outline ending on its axis or a sheet closing to a tip would leave, and slivers narrower than a micrometer, like those a finely sampled outline leaves where its curve turns from one way to the other, whose area the 32-bit coordinates of a large frame would round away, and `assembleFrame` leaves out what of an ornament the moulding buries (`ProfileSolid.ts`): the sunk feet and edges that keep it from floating over the moulding and a back lying on the moulding’s face. A frame that fills its budget, like the garland with its fronds, drops them itself with `unburied` before it counts what is left. The mouldings are taken to hide what they hold; one of glass would need its ornaments spared.

Carvings that only some pieces of a frame carry go through `carvingByPiece`, a shader branch that works out only the carving of the piece a pixel lies on, where a `select` would work out every one of them everywhere.

Louis XIV shell lays a domed scallop shell over every miter, its ribs carved into the mesh, in crackle-free gilt. Where screen-space reflections are enabled, only gold with roughness ≤ 0.25 traces a ray (`burnishedReflections`, which the golden frames take too); rougher leaf still reflects the frame’s studio environment.

To add a frame, give it a folder with its class `<Id>Frame.ts`, add its id to `frameIds` and the frame to `index.ts`. Name it in a room’s or an ingredient’s `frame` to include it in that sampler.

Seven ways to work gold, available in seeded room selections or directly in the Studio:

| Preview | Room | Detail to look for |
| --- | --- | --- |
| `?room=studio&portraits=1&frame=ginkgo` | Salon | The pleated leaves curl clear of their bottle-green channel. Their veins fork twice on the way to the rim. |
| `?room=studio&portraits=1&frame=lancet` | Antechamber | You can see the wall through the two lights and the quatrefoil in each gable of the retable. |
| `?room=studio&portraits=1&frame=ravenna` | Banquet | Look along the gold-glass rail: individual chips catch the light and turn in rings to form stars at the miters. |
| `?room=studio&portraits=1&frame=smalti` | Lobby | Peacock-blue hearts pick out the fans of gold smalti beneath raised star coins. |
| `?room=studio&portraits=1&frame=harvest` | Lobby | Wheat sheaves rise from beaded gilt rails. |
| `?room=studio&portraits=1&frame=kingfisher` | Vesper | Gold wires divide turquoise and cobalt enamel. |
| `?room=studio&portraits=1&frame=prism` | Salon | Folded gold facets form diamonds where the rails meet. |
