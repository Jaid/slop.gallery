# Dishes

A dish is one pickup, not a plate setting. Its folder and registry key are its ID; add its loader to `index.ts`. A `Dish` supplies its mass, inspection distance, primitive colliders and a model in local meters, all at scale 1, and the `scales` it may be served at. Center it over the origin with its foot at y = 0. A round body with a flat underside is a `disc`, four crossed boxes, as Rapier 0.21 gets flat cylinders wrong. Fast and Heavy allow 2048 triangles for the entire dish, Cinematic 8192. Only the dealt dishes load.

Parts that belong together travel together: the grapes are one bunch, the pancakes one stack, and a crème caramel takes the pool it stands in along. Whatever spreads out over the china needs a shape of its own, or it sinks in where the china rises. The dish and the plate own independent Rapier bodies, and nothing of the food belongs to the plate.

`scales` are a dish’s smallest, normal and largest scale. The deal serves it smaller or larger than normal with equal odds, however far either end lies, and mostly close to normal (`rollTriangular` of stable-random). Its meshes and its colliders grow around its foot, and its mass with its volume. Even at its largest it has to stay within the rim of every plate.

Nobody works out where a dish rests. It starts out above the well, by the plate’s `dropHeight`, and Rapier drops it onto the china, so one too wide for the well comes to rest on the shoulder. Tests drop every dish onto every plate at its three declared scales and the two midpoints between them. It has to end up upright, in the middle and on the china instead of in it. Run `bun run test:stress:banquet` to sweep the whole range in steps of 0.02 instead of sampling the midpoints.

The [Banquet deal](../rooms/banquet/settings.ts) serves 5–10 different dishes in random order, so any dish may be missing from a game. That includes `prop-pumpkin`, which steers the Forge to the Halloween Orb, but the deal treats it like all other food; no dish or plate needs to know about the Forge.

## Menu

| Kitchen | Dishes |
| --- | --- |
| [#359](https://github.com/Jaid/slop.gallery/pull/359) | Tiered frosted cake and butter croissant |
| [#360](https://github.com/Jaid/slop.gallery/pull/360) | Roast turkey without sage, Brie wedge, purple grapes and glazed lattice pie |
| [#361](https://github.com/Jaid/slop.gallery/pull/361) | Cut honeycomb and swan cream puff |
| [#362](https://github.com/Jaid/slop.gallery/pull/362) | Roast bream, crème caramel and pumpkin |
| [#363](https://github.com/Jaid/slop.gallery/pull/363) | Boiled lobster, sourdough loaf and stacked pancakes |
