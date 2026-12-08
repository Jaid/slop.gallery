# Portal rings

A portal ring (`base/PortalRing.ts`) is how the shockwave of one of a fusion’s moments looks: a ring of light of its own in the portal’s glow, which leaves the rim as fast as every shockwave (the feel’s `shockwaveSpeed`) and comes to rest about 1.25 radii beyond it (`settling` in `lib/ringNodes.ts`), as bright as its moment’s shockwave (2 at the landing), until it has faded out after its `lifetime`. `index.ts` lists them in order:

- Speckle: a ring of light in the portal’s colors that burns away into broken arcs, white-hot at their edges, crumbling into specks that drift on out.
- Shockwave: the portal’s own shockwave, which the glow draws by itself: thin and cooling to the swirl’s color as it widens on the beats of the images, white-hot and thicker at the other moments.
- Braid: the ring of silk bursting back out of the rim, three strands in the whirl’s trails’ colors (`jewels` of `OrbitTrail`) coiling round it, fraying into filaments.
- Shooting Stars: stars shooting out of the rim, each as fast and as far as its own, over a scalloped crown at their roots.
- Prism: a thin rainbow ring like a halo round the moon, with a fainter one trailing it the other way round.
- Energy: a ring of crackling energy that jumps to a new shape 24 times a second and lashes forks out beyond it.

The moments (`moments.ts`) come in this order: the introduction, each ingredient’s beat yanking it in beside the ember; the catch, the ignition catching them in the whirl; the landing of the ring of silk as the intro ends; the brewing, every turn of the images; and the climax, the result flipping out. The burst kindling the ember, the recoil of a fusion broken off and a fizzle’s pop are none of them and draw the plain shockwave.

Every portal of a game draws the same ring at each moment (`portalRingIds` in `src/lib/gallery/fusion/portalRings.ts`): the environment seed rolls the landing’s, except for the default seed (`?seed=0`), which takes the first, Speckle, and every other moment draws the Shockwave. `?introduction_ring`, `?catch_ring`, `?landing_ring`, `?brewing_ring` and `?climax_ring` name another for their moment (`lib/forcedPortalRings.ts`). `PortalCore` builds only those into its glow, each behind a branch that only runs while the latest shockwave is one of its moments’ and it hasn’t faded out, so a page compiles only the rings it draws, and the frames in between draw nothing of them. On an RX 9060 XT, Speckle added 42 ms to the glow pipeline’s 37 ms to compile, Energy 60 ms, Prism 5 ms, and a glow covering a 2560×1440 frame took 0.9, 1.4 and 0.05 ms longer to draw while the ring showed.

To add one, give it a class `<Name>Ring.ts` here with its id, title, description, lifetime and `glow`, and add it to `index.ts`; `test/unit/portal-rings.test.ts` checks it with the others.
