# Plates

The environment seed picks one china design from `index.ts` for the entire Banquet table. All 5–8 plates share its mesh and material, but each has a different pickup ID and its own dynamic Rapier body. Seed 0 uses the first design.

A `Plate` measures from the middle of its foot at y = 0. Its `radius` must include the furthest point of the lip in every graphics profile: the layout uses it to keep plates apart and on the tabletop. Its `wellRadius` and `wellHeight` describe the flat area that supports a [dish](../dishes/readme.md). The foot, well and inclined rim colliders move with the china.

The [scalloped gilt porcelain](https://github.com/Jaid/slop.gallery/pull/361) has a petrol-blue border crossed by gold swags. The [cobalt chain porcelain](https://github.com/Jaid/slop.gallery/pull/362) has a round lip and linked cobalt lines. Both are sized to serve the whole roast turkey.
