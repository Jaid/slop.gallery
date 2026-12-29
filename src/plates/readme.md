# Plates

The environment seed picks one china design from `index.ts` for the entire Banquet table. All 5–10 plates share its mesh and material, but each has a different pickup ID and its own dynamic Rapier body. Seed 0 uses the first design.

The seed chooses a stretch covering 50–100% of the table’s length and slides it anywhere it fits on the wood. Each plate gets one equal-length, full-width rectangle in that stretch. Its center is rolled independently across and along the rectangle, keeping the rim at least 45 mm from all four edges.

A `Plate` measures from the middle of its foot at y = 0. Its `radius` must include the furthest point of the lip in every graphics profile: the layout uses it to keep plates apart and on the tabletop. Its `wellRadius` and `wellHeight` describe the flat area that supports a [dish](../dishes/readme.md). The foot, well and inclined rim colliders move with the china. It stands on a ring of beads, as Rapier 0.21 may push two flat discs that only partly overlap apart the wrong way, which pulled the food’s feet down onto a flat foot under the well. A plate is no `bullet`, unlike all other pickups: Rapier never checks two bullets against each other, so food let go of a few centimeters above it would fall right through.

Food starts out `dropHeight` above the well, 1 cm unless a plate sets its own, and drops onto the china when the physics starts. So a plate of any shape can serve any dish: a deep bowl would bring its own colliders and a `dropHeight` that starts the food out clear of its walls.

The [scalloped gilt porcelain](https://github.com/Jaid/slop.gallery/pull/361) has a petrol-blue border crossed by gold swags. The [cobalt chain porcelain](https://github.com/Jaid/slop.gallery/pull/362) has a round lip and linked cobalt lines. Both are sized to serve the whole roast turkey.
