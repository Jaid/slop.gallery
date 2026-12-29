# Inhalations

Each environment picks one way for every fusion to draw energy into its ember between the singularity’s burst and the first ingredient’s introduction. The sound follows that choice. The shockwave (`src/portal_rings`), sparks and ingredient trails are independent.

| Inhalation | Example `?seed` | What flows in, and what it leaves behind |
|---|---:|---|
| Wellspring | 0 | Two strands of water braid together above each of eight eddies. They taper as they lift off, leaving the ripples turning on the floor. |
| Astrolabe | 5 | Three engraved celestial wheels turn against each other and spin down into the ember one by one. Seven planets make one last lap on orbits of silver dust, stir them up and crumble. |
| Starfall | 14 | Stars kindle in clouds of glowing dust, then plunge into the ember and pull their dust behind them. Some of it never makes it. It sinks like snow and goes out grain by grain. |
| Stormcall | 4 | Bolts strike out of the wall and the floor one after another, until the ember draws on all of them at once. The last channels are pinched into strings of pearls, which come apart grain by grain. |
| Twister | 20 | 280 motes twist in ever faster, each with a curved, forked wake behind its white-hot head. The ways they came freeze into twin contrails, crumble and fall in curved streaks of pearly ice crystals. |
| Shatter | 28 | A glass sphere shatters into 320 triangular facets. They tumble apart and fall into the ember, but for the splinters flung out the farthest, which glint one last time as they turn. |
| Attractor | 8 | Sparks race along the wings of a strange attractor, never on the same path twice. The wings wind up into their two eyes. The last few rounds stay behind as a faint trace, until the smallest flutter tears it apart. |
| Andromeda | 1 | Two spiral galaxies swing past each other, fling out long tails of stars and merge. The stars flung out the farthest drift off and go out one by one. |
| Cassini | 3 | A little moon strays too close. The tide cracks its crust and unrolls it into a ring of molten rubble. Its dust stays in orbit, a thin cold ring like Saturn’s that glints and wears away. |
| Alveoli | 23 | The airways of a lung fork three ways, five times over, and every fork lights up white. The ember breathes all of it in. What stays hangs like breath in cold air, condenses into thousands of droplets and dries up patch by patch. |

`choice.ts` uses a dedicated `['fusion', 'inhalation']` child of the environment seed. The order of `inhalationIds` matters: seed 0 takes the first, the others roll uniformly by index. Changing the room, work, orb or any other roll doesn’t change the choice.

Vacuum (`src/lib/gallery/fusion/charge.ts`) pinches the ember and the room inward, snaps open halfway through the inhalation and rebounds. The ember has to swell by the very light it takes in, so every design goes through three parts, each a uniform from 0 to 1 in `base/Inhalation.ts`:

- **`story`**, until the ember is pinched the hardest (`chargePinch`): the design sets its scene, and all of it hangs in the room.
- **`swell`**, until the ember snaps open (`chargePeak`): it falls in. `fallen(order)` tells how far something has come, ever faster, by who goes first.
- **`aftermath`**, until the first introduction: nothing falls in anymore, but whatever the ember left behind vanishes in a way of its own. `gone(order, share)` tells how far, and `coast` is the aftermath slowing down.

Some designs keep a few of their own instances for that, like Starfall’s dust or Shatter’s splinters. The others `leave` an `Aftermath` (`base/Aftermath.ts`, the designs in `aftermaths/`): a second draw of ten to twenty-five thousand grains, a child of the inhalation that warms, moves, takes on its hue and is disposed of with it. It only draws once the ember swells. `lib/carried.ts` drifts its grains on three octaves of eddies, each carrying the next, so what comes off in one place draws out into veils. Both extend `base/InhalationLayer.ts`, which holds the clocks and the helpers. A pipeline takes eight vertex buffers, five of which an instanced mesh needs for itself, so an aftermath with more than three `seeds` has to share one through `woven`. It also passes on sixteen values to its fragments at most.

Wellspring is the model for it: the ember swallows its spray, and the pools on the floor turn on and dissolve. It alone keeps a `pace` of its own, by which its water rises ahead of the snap and trickles in after it. `feel.chargePower` controls the reaction, not the clock of the score. The inhalation’s Crown ring stays linked to the live radius.

`PortalVisuals` builds only the selected design. It starts drawable with zero gain so the loading screen and the fusion and orb preparations warm the right pipeline. The wall, floor, ceiling and palette aren’t known yet, so Starfall and Wellspring read the room’s heights in `place`. Set them through uniforms when the portal takes the mesh over, never by rebuilding its geometry or material. `update` runs on the fusion’s clock, with no simulation history. The effect lasts a pulse, or a pulse and a half for three ingredients. Outside that window it draws nothing.

The seed picks the design, not its colors. `paint` takes the OkHSL hue of the fusion’s packed color, or the portal’s blue swirl for an untinted fusion. Each design mixes shades of that hue. `ink(saturation, lightness, luminance)` sets the first two in OkHSL percent and scales the resulting linear RGB to the requested luminance, so even the brightest accents keep their light output across hues. This happens once at handoff, not in the shader or on each frame.

To add an inhalation, extend `base/Inhalation.ts`, register the constructor in `index.ts`, append its ID to `choice.ts` and give it a score in `src/lib/audio/inhalation/choice.ts`. Appending one changes what the seeds other than 0 roll.
