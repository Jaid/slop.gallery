# Canvas materials

A canvas material (`base/CanvasMaterial.ts`) is the surface a work’s image is painted or printed on. Every canvas material lives in a folder of its own, `src/canvas_materials/<id>`, with whatever only it needs, like the impasto’s `knifeRelief.ts`, and `index.ts` holds one of each by its id. `lib/canvasMaterialIds.ts` lists the ids, so the types and the WebMCP tools know them without loading any shader.

A work without a canvas material shows its image flat and unlit. `?canvas_material=<id>` sets the material for native portraits. Independently, `?new_canvas_material=<id>` sets the material for imports and successful fusion outputs, even when the fusion returns the same image. For example, `?canvas_material=linen&new_canvas_material=impasto` hangs the native works on linen and puts new work on impasto. A missing or unknown id is ignored. Without the override, a fusion result is on the canvas material an item contributed, like the Frost Orb’s `diamond-dust` (`Orb.canvasMaterial`), otherwise on that of the first of its portraits that has one, the hung portrait before the thrown one, and otherwise flat.

Without `?new_canvas_material`, imports are flat unless `add_portrait` specifies a `canvas_material`. A portrait passes its material on to a fusion’s result whether it is native or imported, like a native work hung on linen by `?canvas_material`. The Sandbox turntable follows the same distinction for catalog artworks and external image URLs.

## Finishes

To compare finishes on the same work, open `?room=studio&portraits=1&seed=0&canvas_material=cyanotype` and substitute any ID below.

| ID | Surface |
| --- | --- |
| `linen` | Paint sunk into woven loom linen. |
| `impasto` | Thick oil laid along the image contours with a palette knife. |
| `nacre` | Translucent ink over abalone shell. |
| `rag` | Cold-pressed cotton rag with pale flecks on its raised tooth. |
| `wax` | A veil of beeswax. |
| `baryta` | Satin baryta photographic paper. |
| `moire` | Watered silk with pressed ribs. |
| `silverplate` | A silver looking glass with angle-dependent tone reversal. |
| `trichrome` | Three registered halftone sheets. |
| `isogilt` | Contour foil stamping. |
| `prism-sweep` | RGB exposure foil. |
| `intaglio-rare` | Three-plate foil engraving. |
| `craquelure` | Aged oil varnish broken into islands by fine cracks. |
| `azulejo` | Tin-glazed tiles set in grout. |
| `guilloche` | Translucent enamel over engine-turned silver. |
| `diamond-dust` | Crushed glass on a silkscreen print. |
| `agamograph` | A pleated accordion print. Walk from left to right to exchange a plum-and-apricot key print for the original colors. |
| `cyanotype` | Prussian blue on laid paper, with wire marks and uncoated margins where the brush stopped. |
| `marquetry` | Eight bookmatched slices of figured maple, joined by ebony stringing and stained with the image. |
| `needlepoint` | Diagonal stitches of twisted wool. Look closely: each length takes a single dye color from the picture. |
| `repousse` | Hammered copper relief. The bright parts are burnished high points and the shadows collect verdigris. |

## Rendering

`createMaterial(map, size)` makes a material of its own for each image, which spans `size` in meters on its work, a turntable’s crop included: a physical node material that shades the image plane in the room’s light and mirrors the dim gallery the frames mirror (`frameStudio.ts`), and mixes that over the flat image by its `strength` in linear light, after the shading, so a faint finish keeps the image’s colors and only adds its relief and sheen. Strength 0 is the flat image to the pixel. The image plane lies around the image’s middle facing +z, in meters, so every feature has its real size whatever the size of the work, and `scale` grows them all. What a material takes from the size of the work or the image, like `uvPerMeter` or the impasto’s texel sizes, it takes as uniforms rather than constants, which the shader code would hold as literals: so a canvas material compiles one pipeline for works of every size, which the `load_canvas_material` WebMCP tool prepares ahead of the first work on it (see the rendering readme’s preparations), while each image builds the node graphs of its own material as it first shows. The unit test fails once two sizes shade with other constants. What a material reads from the image is measured in meters too: the isogilt’s foil and the intaglio’s grooves are as wide on every work where their contours have room, the blurs they read the picture through are as wide, and the impasto’s strokes are as long. `lib/canvasSurface.ts` hands each material the image, its luminance, the position, the view direction and `fine(size)`, which fades features out before they shrink below a few pixels. The linen (`linen/paintLinen.ts`, which the proof editor paints with too) goes further: its weave is a sum of a few waves, each filtered by how many of its cycles a pixel spans, so the threads stay as fine as the pixels can draw them and settle to their average color and relief from afar instead of beating into moiré. The rag (`rag/paintRag.ts`, which the proof editor paints with too) sharpens its felt tooth toward flat crests and hollows with steep edges by its `sharpness`, which keeps as much relief, ink and cotton as the soft tooth and never draws an edge narrower than the felt changes across a pixel, and it tilts the normal by the slope across the pixel’s footprint rather than by screen-space derivatives, which would cut sharp edges into blocks. The craquelure (`craquelure/crackCell.ts`), the azulejo, the guilloché and the diamond dust each paint with a `paint<Name>.ts` too, which takes its knobs as `Amount`s, numbers or the proof editor’s uniforms. The craquelure’s islands and the azulejo’s tiles tilt the normal by exact slopes, each its own way, and draw their cracks and grout no narrower than a pixel but no darker over it than they are wide. The guilloché leaves its grooves to the silver’s anisotropy once a pixel spans them. The diamond dust doubles the squares its grains lie in until a pixel spans one, so from afar each pixel flashes as one grain standing for all it covers, and between two sizes each coarser square picks one at random rather than blending facets. The impasto’s knife strokes follow the picture’s contours, so they are laid for each image anew, at 1600 texels per meter, fewer on works larger than about 3.3 m², which takes about a second of work: up to four workers share it band by band (`impasto/knifeStrokes.worker.ts`), and its relief shows flat until they are done. Each stroke is drawn antialiased, its edge at least a texel wide and its bristles and lip filtered by how fine they are against a texel, into half floats, whose steps of height are too fine to light up as terraces. The shader tilts the normal by the relief’s slope across neighboring texels (`textureSlope` in `src/lib/materials/filters.ts`), which changes smoothly within a texel, rather than by screen-space derivatives, which would light every texel as a flat facet.

The two holographic finishes (`base/FoilCanvasMaterial.ts`) respond to the viewer and the strongest direct light at the center of the print in the scene drawing it. A directional light supplies its direction, a point or spot lamp its position, so its direction varies across the print. The choice follows the live intensities, lamp ranges and spot cones; ambient and hemisphere fill illuminate the print without sweeping its foil.

Every material lists its `influences` (`lib/influence.ts`): what in a work’s surroundings changes how it looks, each an `Influence` of a `base` – `angle` where its own shading reads the view, `distance` where it fades or filters features by the pixel footprint, `time`, `light` and `texture`, what it reads of the image – and a `description` of how, with lengths worked out from the material’s fields. Every one answers the light and paints the image; none reads the clock. The unit test fails when a shader starts or stops reading the view, the pixel footprint or the clock without its influences saying so.

The original materials came out of the [Canvas materials editor on Hive](https://canvas-materials.hive.lan) (`private/agent/surface-proofs`), with a slider for the strength and each of their knobs. Their fields hold the values Jaid picked there, like the linen’s scale of 0.5 at 10% strength. While a work is carried it shows flat and faint, like any other.

To add a canvas material, give it a folder with its class `<Id>CanvasMaterial.ts`, add its id to `canvasMaterialIds` and the material to `index.ts`. Include its surface here and in `canvasMaterialNames` in `src/lib/webmcp/tools.ts` so callers can tell the finishes apart.
