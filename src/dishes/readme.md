# Dishes

A dish is one pickup, not a plate setting. Its folder and registry key are its ID; add its loader to `index.ts`. A `Dish` supplies its mass, inspection distance, primitive colliders and a `DishModel` in local meters, all at scale 1, and the `scales` it may be served at. Center it over the origin with its foot at y = 0, on the contact patches of `roundFoot` or `ovalFoot`: on a single broad face it leans at some scales. Fast and Heavy allow 2048 triangles for the entire dish, Cinematic 8192. Only the dealt dishes load.

Parts that belong together travel together: the grapes are one bunch, the pancakes one stack. If liquid should stay behind, give the model an `onPlate` model in the same frame. It counts against the food budget, but draws with the china and has no separate collider. The dish and the plate own independent Rapier bodies.

`scales` are a dish’s smallest, normal and largest scale. The deal serves it smaller or larger than normal with equal odds, however far either end lies, and mostly close to normal (`rollTriangular` of stable-random). Its meshes, what it leaves on the china and its colliders grow around its foot, and its mass with its volume. Even at its largest it has to stay within the rim of every plate, and beyond its normal size its foot may reach at most 4 mm into the shoulder.

The [Banquet deal](../rooms/banquet/settings.ts) serves 5–10 different dishes in random order, so any dish may be missing from a game. That includes `prop-pumpkin`, which steers the Forge to the Halloween Orb, but the deal treats it like all other food; no dish or plate needs to know about the Forge.

## Menu

| Kitchen | Dishes |
| --- | --- |
| [#359](https://github.com/Jaid/slop.gallery/pull/359) | Tiered frosted cake and butter croissant |
| [#360](https://github.com/Jaid/slop.gallery/pull/360) | Roast turkey without sage, Brie wedge, purple grapes and glazed lattice pie |
| [#361](https://github.com/Jaid/slop.gallery/pull/361) | Cut honeycomb and swan cream puff |
| [#362](https://github.com/Jaid/slop.gallery/pull/362) | Roast bream, crème caramel and pumpkin |
| [#363](https://github.com/Jaid/slop.gallery/pull/363) | Boiled lobster, sourdough loaf and stacked pancakes |
