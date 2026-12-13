# Inhalations

Each environment picks one way for every fusion to draw energy into its ember between the singularity’s burst and the first ingredient’s introduction. This is separate from the optional shockwave of the inhalation (`src/portal_rings`), the sparks and the sound.

| Inhalation | Example `?seed` | What flows in |
|---|---:|---|
| Wellspring | 0 | Ripples spread on the floor as eight twisting ribbons of water and their spray rise into the ember. |
| Astrolabe | 1 | Three engraved celestial wheels turn against each other and collapse in sequence. |
| Starfall | 9 | Stars plunge into the ember, pulling clouds of glowing dust behind them. |
| Stormcall | 2 | Branching channels draw electricity from the wall and floor. |
| Slipstream | 4 | 280 motes trail curved, forked wakes as they spiral inward. |

`choice.ts` uses a dedicated `['fusion', 'inhalation']` child of the environment seed. The order of `inhalationIds` matters: seed 0 takes the first, the others roll uniformly by index. Changing the room, work, orb or any other roll doesn’t change the choice.

`PortalVisuals` builds only the selected mesh. It starts drawable with zero gain so the loading screen and the fusion and orb preparations warm the right pipeline. The wall, floor, ceiling and palette aren’t known yet, so Starfall and Wellspring read the room’s heights in `place`. Set them through uniforms when the portal takes the mesh over, never by rebuilding its geometry or material. `update` runs on the fusion’s clock, with no simulation history. The effect lasts a pulse, or a pulse and a half for three ingredients. Outside that window it draws nothing.

The seed picks the design, not its colors. `paint` takes the OkHSL hue of the fusion’s packed color, or the portal’s blue swirl for an untinted fusion. Each design mixes shades of that hue. `ink(saturation, lightness, luminance)` sets the first two in OkHSL percent and scales the resulting linear RGB to the requested luminance, so even the brightest accents keep their light output across hues. This happens once at handoff, not in the shader or on each frame.

To add an inhalation, extend `base/Inhalation.ts`, register the constructor in `index.ts` and append its ID to `choice.ts`.
