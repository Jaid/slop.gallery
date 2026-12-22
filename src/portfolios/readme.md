# Portfolios

A portfolio is a collection of default works. Each work has a folder of its own under `<portfolio>/artworks/`, whose name is its ID, unique across all portfolios. The folder holds `image.jxl`, cropped to exactly the aspect of the work’s ratio, and `meta.ts` with its title, image source and ratio. Creator, year and description are optional. Without a creator or year the title is vertically centered on the name plate; without a description the work has no Listen action and aiming at its name plate opens no artwork overlay.

With AI enabled and connected, aim at a work without a description or at its name plate and press **E** to **Interpret** it. The gallery generates a caption for this session, replacing the title, creator and year as the model supplies them. As soon as the first words of the description arrive, **E** offers **Listen** instead. While the caption is being written, of a hung work, the curator’s eye floats in front of it and skims it with a beam of light, showing the work’s X-ray where it looks, its wireframe or, with `?xray_engine=ai`, a radiograph the AI paints as a robot’s scanners would see it, a wireframe over every surface and the outlines of what things and beings hold inside (`src/lib/gallery/interpretation`, see the rendering readme and `src/lib/xray`), and the work keeps its title, creator and year until the eye has gone back into it and its name plate has rolled to the new ones, which a narration asked for meanwhile waits for.

The meta may also name the `canvasMaterial` its image is on (`src/canvas_materials`), with `canvasParameters` for that material’s shader parameters, like `{scale: 1.5}` for larger azulejo tiles. `?canvas_material` puts every default work on another canvas material instead, which leaves those values behind. A narrated work adds `narration.opus` and its letter timing `narration.json`, which `bun scripts/alignNarrations.ts` measures. The portfolio’s `index.ts` lists its works. Their order decides which work takes which slot, so append new works instead of reordering.

Every world picks the portfolios it takes its default works from in `portfolios`, and for now every world takes all of them. A world hangs each work in a free slot of the work’s ratio while one is left. Works of a ratio without a free slot stay in the catalog. For example, the Cell has slots for 16:9 works such as “Warm and Alive”. The Studio and Knottingham have no slots at all.

- `slop_gallery`: the gallery’s own works, so far the Sloperator’s portrait, which is also the narrator’s avatar
- `italian_brainrot`: Italian Brainrot
- `internet_culture`: Internet Culture
- `history_of_generative_ai`: History of Generative AI
- `tpot`: TPOT
- `information_technology`: Information Technology
