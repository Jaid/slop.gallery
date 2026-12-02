# Orbs

An orb (`base/Orb.ts`) is a kind of glass ball the player carries and throws: an ingredient of the fusion of a portrait it is thrown into, which a success uses up. Every orb lives in a folder of its own, `src/orbs/<id>`, with the glass it is made of and, if a scene fills it, the photograph a fusion’s portal shows of it, and `index.ts` holds one of each, with the groups the game draws from: `orbs`, `promptOrbs` and `randomOrbs`.

What an orb brings along it only names by its id: its `mood` (`src/moods`), which comes over the world while the player holds it (the Atelier for the Paint Orb and Impasto for the Impasto Orb), the `frame` or frames its fusion’s result wears (`src/frames`), the `canvasMaterial` the result’s image is on (`src/canvas_materials`) and the party `effect` or effects that burst out of its fusion’s portal and out of the alchemy machine’s cannon (`src/party_effects`). Of several frames or effects, every game rolls one by its seed, like the Horror Orb’s blood, staring eyes or flesh tendrils. None of those knows the orb.

`base` holds what orbs are built from: `Orb.ts`, `PromptOrb.ts` for an orb filled with a scene, which contributes a prompt and leaves a Transparent Orb behind, and `OrbGlassMaterial.ts`, the glass every orb’s own material fills with its scene. `lib` holds the shader helpers those fills share. `#component/Orb` is the prop of any of them.

Every ball has glass of its own, which builds its node graphs as the ball first draws. `orb.glass(options)` hands a new ball the glass `orb.prepareGlass(options)` made ahead, if any, which a preparation drew so it builds nothing then, like the `load_orb` WebMCP tool’s, which prepares everything an orb brings to its fusion (see the rendering readme’s preparations).

To add an orb, give it a folder with its class `<Id>Orb.ts`, its glass material and its `photo.jxl`, and add it to `index.ts`; whatever makes it turn up in the game names it there, like `randomOrbs` or the alchemy machine’s `flavorSteering`.

## Fusion surfaces

Each themed orb gives the resulting portrait a finish of its own:

| Orb | Canvas material | Surface |
| --- | --- | --- |
| Frost | `fern-ice` | Feathery rime growing across a cold window |
| Halloween | `lantern-paper` | Pleated lantern paper with bat windows cut through the hems |
| Horror | `bloodshot` | A wet membrane threaded with blood vessels |
| Impasto | `knife-fan` | Heavy oil swept into glossy fans by a pivoting palette knife |
| Paint | `filbert` | Short, crossing strokes of matte gouache that carry the picture’s colors |
| Spook | `spirit-plate` | Silvered glass with a green second exposure that shifts with the viewer |

The Transparent Orb is empty: it does not replace the input portrait’s finish. Use `?room=studio&portraits=1&canvas_material=spirit-plate` (or any of the IDs above) to inspect a finish without running a fusion.

## Frost Orb

The Frost Orb holds a snow globe whose crystal and ice cap roll with the glass while its snow keeps falling toward the floor. It casts Blizzard and asks for a recognizable portrait caught in a winter storm. Without AI the portrait takes the orb’s icy glow and the usual vignette. The result wears either the snow-capped `glacier` frame or the chiseled `frost` frame, is seen through the frosted `fern-ice` pane, and emerges in a burst of snow, mist and ice shards. `?item=prop-orb-frost` puts it on a pedestal in the Sandbox.
