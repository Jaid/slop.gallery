# Landing rings

A landing ring (`base/LandingRing.ts`) is how the shockwave greeting the ring of silk’s landing looks as a fusion’s intro ends: a ring of light of its own in the portal’s glow, which leaves the rim as fast as every shockwave (the feel’s `shockwaveSpeed`) and comes to rest about 1.25 radii beyond it (`settling` in `lib/ringNodes.ts`), until it has faded out after its `lifetime`. `index.ts` lists them in order:

- Speckle: a ring of light in the portal’s colors that burns away into broken arcs, white-hot at their edges, crumbling into specks that drift on out.
- Shockwave: a shockwave like the beats’, only white-hot, thicker and far brighter, which the glow draws by itself.
- Braid: the ring of silk bursting back out of the rim, three strands in the whirl’s trails’ colors (`jewels` of `OrbitTrail`) coiling round it, fraying into filaments.
- Shooting Stars: stars shooting out of the rim, each as fast and as far as its own, over a scalloped crown at their roots.
- Prism: a thin rainbow ring like a halo round the moon, with a fainter one trailing it the other way round.
- Energy: a ring of crackling energy that jumps to a new shape 24 times a second and lashes forks out beyond it.

Every portal of a game draws the same one: the environment seed rolls it (`landingRingId` in `src/lib/gallery/fusion/landingRing.ts`), except for the default seed (`?seed=0`), which takes the first, Speckle, unless `?landing_ring` names one (`lib/forcedLandingRing.ts`). `PortalCore` builds only that one into its glow, behind a branch that only runs from the landing until the first beat’s shockwave takes over or the ring has faded out, so a page compiles one landing ring, and the frames before and after it draw nothing of it. On an RX 9060 XT, Speckle added 42 ms to the glow pipeline’s 37 ms to compile, Energy 60 ms, Prism 5 ms, and a glow covering a 2560×1440 frame took 0.9, 1.4 and 0.05 ms longer to draw while the ring showed.

To add one, give it a class `<Name>Ring.ts` here with its id, title, description, lifetime and `glow`, and add it to `index.ts`; `test/unit/landing-rings.test.ts` checks it with the others.
