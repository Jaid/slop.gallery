# Portal rings

A portal ring (`base/PortalRing.ts`) is how the shockwave of one of a fusion’s moments looks: a ring of light of its own in the portal’s glow, which leaves the rim as fast as every shockwave (the feel’s `shockwaveSpeed`) and comes to rest about 1.25 radii beyond it (`settling` in `lib/ringNodes.ts`), as bright as its moment’s shockwave (2 at the landing), until it has faded out after its `lifetime`. `index.ts` lists them in order:

- Speckle: a ring of light in the portal’s colors that burns away into broken arcs, white-hot at their edges, crumbling into specks that drift on out.
- Shockwave: the portal’s own shockwave, which the glow draws by itself: thin and cooling to the swirl’s color as it widens on the beats of the images, white-hot and thicker at the other moments.
- Braid: the ring of silk bursting back out of the rim, three strands in the whirl’s trails’ colors (`jewels` of `OrbitTrail`) coiling round it, fraying into filaments.
- Shooting Stars: stars shooting out of the rim, each as fast and as far as its own, over a scalloped crown at their roots.
- Prism: a thin rainbow ring like a halo round the moon, with a fainter one trailing it the other way round.
- Energy: a ring of crackling energy that jumps to a new shape 24 times a second and lashes forks out beyond it.
- Ripples: thin rings running out one after another like a stone dropped into still water, each fainter, slower and nearer than the one before, glinting.
- Comets: five comets racing round the portal as the ring opens out, their long tails spiraling back in toward the rim.
- Vapor: a smoke ring of glowing vapor rolling out of the rim, billowing as it slows and thinning into wisps.
- Eclipse: a thin brilliant ring with pearly streamers of corona feathering out of it and a dazzling diamond flashing on it, with a short cross of spikes upright on the screen like a star’s caught in a lens.
- Glitch: a ring of corrupted signal, broken into arcs that jump by whole steps, split into red, green and blue and torn sideways in bands, flickering 30 times a second.
- Aurora: curtains of an aurora unfurling out of the rim, a sharp lower border folding round the portal, rays rising out of it into the swirl’s color, with a fainter curtain behind.
- Fireflies: a swarm of fireflies bursting out of the rim in a flash, each flying out as far as its own and wandering on, blinking at a pace of its own.
- Neon: two tubes of neon striking like a sign switching on, stuttering until they catch, broken where their electrodes are, one stretch never quite catching.

`NoneRing.ts` is no ring at all: a moment told to draw none sends out no shockwave. It is a choice for every moment (`ringChoices`), but no seed rolls it.

The moments (`moments.ts`) come in this order: the emergence, the burst the ember emerges from; the introduction, each ingredient’s beat yanking it in beside the ember; the catch, the ignition catching them in the whirl; the landing of the ring of silk as the intro ends; the brewing, every turn of the images; the consumption, the turn the outcome falls on, or the first after it, which surfaces no image as the climax consumes the satellites, as faint as the brewing’s; the climax, the result flipping out; and the vanish, the portal vanishing after it. The vanish’s shockwave outlives the disc, so it runs out in the disc’s full size (`pulseSize` of the envelope, `waveRadius` of `PortalCore`, whose glow reaches out for it) and dies away along with the portal’s light. The recoil of a fusion broken off and a fizzle’s pop are none of them and draw the plain shockwave.

Every portal of a game draws the same ring at each moment (`portalRingIds` in `src/lib/gallery/fusion/portalRings.ts`): the environment seed rolls the landing’s, except for the default seed (`?seed=0`), which takes the first, Speckle, the consumption and the vanish draw none and every other moment draws the Shockwave. `?emergence_ring`, `?introduction_ring`, `?catch_ring`, `?landing_ring`, `?brewing_ring`, `?consumption_ring`, `?climax_ring` and `?vanish_ring` name another for their moment, or `none` (`lib/forcedPortalRings.ts`). `PortalCore` builds only those into its glow, each behind a branch that only runs while the latest shockwave is one of its moments’ and it hasn’t faded out, so a page compiles only the rings it draws, and the frames in between draw nothing of them. On an RX 9060 XT, compiled cold, each added this much to the glow pipeline’s 37 ms and to the 0.43 ms a glow covering a 2560×1440 frame takes to draw while it showed: Speckle 43 ms and 0.9 ms, Braid 50 and 0.64, Shooting Stars 7 and 0.08, Prism 7 and 0.05, Energy 57 and 1.4, Ripples 18 and 0.21, Comets 11 and 0.1, Vapor 30 and 0.74, Eclipse 37 and 0.75, Glitch 9 and 0.12, Aurora 27 and 0.38, Fireflies 17 and 0.26, Neon 7 and 0.05, none 2 and nothing.

To add one, give it a class `<Name>Ring.ts` here with its id, title, description, lifetime and `glow`, and add it to `index.ts`; `test/unit/portal-rings.test.ts` checks it with the others. Adding one to `portalRings` changes which landing ring seeds other than the default roll.
