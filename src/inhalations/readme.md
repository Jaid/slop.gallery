# Inhalations

Each environment picks one way for every fusion to draw energy into its ember between the singularity’s burst and the first ingredient’s introduction. The sound follows that choice. The shockwave (`src/portal_rings`), sparks and ingredient trails are independent.

| Inhalation | Example `?seed` | What flows in |
|---|---:|---|
| Wellspring | 0 | Two strands of water braid together above each of eight eddies. They taper as they lift off, leaving the ripples turning on the floor. |
| Astrolabe | 12 | Three engraved celestial wheels turn against each other and collapse in sequence. |
| Starfall | 17 | Stars plunge into the ember, pulling clouds of glowing dust behind them. |
| Stormcall | 9 | Branching channels draw electricity from the wall and floor. |
| Slipstream | 2 | 280 motes trail curved, forked wakes as they spiral inward. |
| Tesseract | 4 | Two nested hypercubes of light unfold around the ember, turning through the fourth dimension ever faster, and fold into it. |
| Seraph | 37 | Six wings of light unfurl around the ember feather by feather, beat forward as Vacuum pinches it, fold around it as it snaps open and dissolve, shedding motes. |
| Collider | 20 | Two particle beams rush around a figure eight. They meet in a flash and spray a fan of curling particle tracks. |
| Rupture | 1 | A glass sphere splits into 320 triangular facets. The pieces tumble apart, catch the light and fall back into the core. |

`choice.ts` uses a dedicated `['fusion', 'inhalation']` child of the environment seed. The order of `inhalationIds` matters: seed 0 takes the first, the others roll uniformly by index. Changing the room, work, orb or any other roll doesn’t change the choice.

Vacuum (`src/lib/gallery/fusion/charge.ts`) pinches the ember and the room inward, snaps open halfway through the inhalation and rebounds. Each design has its own pacing through those three moments. `feel.chargePower` controls the reaction, not the clock of the score. The inhalation’s Crown ring stays linked to the live radius.

`PortalVisuals` builds only the selected mesh. It starts drawable with zero gain so the loading screen and the fusion and orb preparations warm the right pipeline. The wall, floor, ceiling and palette aren’t known yet, so Starfall and Wellspring read the room’s heights in `place`. Set them through uniforms when the portal takes the mesh over, never by rebuilding its geometry or material. `update` runs on the fusion’s clock, with no simulation history. The effect lasts a pulse, or a pulse and a half for three ingredients. Outside that window it draws nothing.

The seed picks the design, not its colors. `paint` takes the OkHSL hue of the fusion’s packed color, or the portal’s blue swirl for an untinted fusion. Each design mixes shades of that hue. `ink(saturation, lightness, luminance)` sets the first two in OkHSL percent and scales the resulting linear RGB to the requested luminance, so even the brightest accents keep their light output across hues. This happens once at handoff, not in the shader or on each frame.

To add an inhalation, extend `base/Inhalation.ts`, register the constructor in `index.ts` append its ID to `choice.ts`, set its pacing in `charge.ts` and give it a score in `src/lib/audio/inhalation/choice.ts`.
