# Portfolios

A portfolio is a collection of default works. Each work has a folder of its own under `<portfolio>/artworks/`, whose name is its ID, unique across all portfolios. The folder holds `image.jxl`, cropped to exactly the aspect of the work’s ratio, and `meta.ts` with its title, creator, description and ratio. The meta may also name the `canvasMaterial` its image is on (`src/canvas_materials`), with `canvasParameters` for that material’s shader parameters, like `{scale: 1.5}` for larger azulejo tiles. `?canvas_material` puts every default work on another canvas material instead, which leaves those values behind. A narrated work adds `narration.opus` and its letter timing `narration.json`, which `bun scripts/alignNarrations.ts` measures. The portfolio’s `index.ts` lists its works. Their order decides which work takes which slot, so append new works instead of reordering.

Every world picks the portfolios it takes its default works from in `portfolios`, and for now every world takes all of them. A world hangs each work in a free slot of the work’s ratio while one is left. Works of a ratio without a free slot stay in the catalog, like the wide Creation of Chick in the gallery, which only the Studio and the Cell have slots for, or every work in Knottingham, which has none.

- `legacy`: the works the gallery opened with
- `slop_gallery`: the gallery’s own works, so far the Sloperator’s portrait, which is also the narrator’s avatar
