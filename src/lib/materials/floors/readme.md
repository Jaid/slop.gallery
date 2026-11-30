# Studio floor finishes

Five procedural finishes are available in the Studio’s floor pool. They are not assigned to rooms in the Gallery:

| ID | Finish |
| --- | --- |
| `herringbone` | Walnut parquet, 13 cm × 52 cm blocks with individual grain and occasional knots. |
| `cotto` | Unglazed hexagonal clay tiles, 24 cm across the flats, set in lime mortar. |
| `encaustic` | 28 cm cement tiles with indigo eight-point stars, rust diamonds and circles made from adjoining corners. |
| `zellige` | 13 cm sea-green glazed tiles, with irregular joints, pooled glaze and subtly tilted surfaces. |
| `cork` | Staggered 60 cm × 30 cm waxed cork tiles, with compressed bark granules and fine pores. |

The Studio rolls these along with the existing floors on nonzero seeds; seed zero still starts with the Cell’s floor. To choose one, open `?room=studio&development=true` and set **Studio → Floor** in world tuning, or use `set_world_tuning` with, for example, `{values: {studio: {floor: 'zellige'}}}`. Floor changes apply live. The materials load only when selected.

All five map their patterns in world meters, not mesh UVs, so separate slabs agree at their edges. The square tile patterns and cork joints begin at the north-west corner of the Studio; the parquet and hexagons follow a fixed world grid. Joints, fine grain and relief fade with the pixel footprint. Heavy graphics use the shared planar mirror with each finish’s own strength and blur; Fast allocates no reflector. The Studio’s mirror controls can further change that reflection.
