# Orbs

An orb (`base/Orb.ts`) is a kind of glass ball the player carries and throws: an ingredient of the fusion of a portrait it is thrown into, which a success uses up. Every orb lives in a folder of its own, `src/orbs/<id>`, with the glass it is made of and, if a scene fills it, the photograph a fusion’s portal shows of it, and `index.ts` holds one of each, with the groups the game draws from: `orbs`, `promptOrbs` and `randomOrbs`.

What an orb brings along it only names by its id: its `mood` (`src/moods`), which comes over the world while the player holds it (the Atelier for the Paint Orb and Impasto for the Impasto Orb), the `frame` or frames its fusion’s result wears (`src/frames`), the `canvasMaterial` the result’s image is on (`src/canvas_materials`) and the party `effect` or effects that burst out of its fusion’s portal and out of the alchemy machine’s cannon (`src/party_effects`). Of several frames or effects, every game rolls one by its seed, like the Horror Orb’s blood, staring eyes or flesh tendrils. None of those knows the orb.

`base` holds what orbs are built from: `Orb.ts`, `PromptOrb.ts` for an orb filled with a scene, which contributes a prompt and leaves a Transparent Orb behind, and `OrbGlassMaterial.ts`, the glass every orb’s own material fills with its scene. `lib` holds the shader helpers those fills share. `#component/Orb` is the prop of any of them.

Every ball has glass of its own, which builds its node graphs as the ball first draws. `orb.glass(options)` hands a new ball the glass `orb.prepareGlass(options)` made ahead, if any, which a preparation drew so it builds nothing then, like the `load_orb` WebMCP tool’s, which prepares everything an orb brings to its fusion (see the rendering readme’s preparations).

To add an orb, give it a folder with its class `<Id>Orb.ts`, its glass material and its `photo.jxl`, and add it to `index.ts`; whatever makes it turn up in the game names it there, like `randomOrbs` or the alchemy machine’s `flavorSteering`. Give the result its own `canvasMaterial` in `src/canvas_materials`; use `?room=studio&canvas_material=<id>` to preview the finish without a fusion. The Transparent Orb contributes only a clear crystal finish. It still uses the original image without asking a model to edit it, and the room still frames the result.

## Frost Orb

The Frost Orb holds a snow globe whose crystal and ice cap roll with the glass while its snow keeps falling toward the floor. It casts Blizzard and asks for a recognizable portrait caught in a winter storm. Without AI the portrait takes the orb’s icy glow and the usual vignette. The result wears either the snow-capped `glacier` frame or the chiseled `frost` frame, sits under `hoarfrost` glass, with ice flowers and banks of blue-white rime, and emerges in a burst of snow, mist and ice shards. `?item=prop-orb-frost` puts it on a pedestal in the Sandbox.
