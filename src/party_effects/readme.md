# Party effects

A party effect (`base/PartyEffect.ts`) is a special effect that bursts out of a point in the world: sprites the GPU animates by the seconds since then, in one instanced draw, and a sound that plays once at that moment. Every party effect lives in a folder of its own, `src/party_effects/<id>`, with its sprites, the flights they follow and its sound, and `index.ts` holds one of each by its id: `bats`, `blizzard`, `blood`, `eyes`, `ghosts`, `smears`, `strokes`, `tendrils` and `tinsel`.

The Frost Orb’s `blizzard` bursts into 28 squalls, 64 tumbling snowflakes, 32 shards and 140 dust motes. `SwirlingBlizzard` flies all four on a single instanced mesh; `flights.ts` also places the chimes and frames the burst for the camera.

The Christmas Orb’s `tinsel` bursts into 64 lengths of tinsel, 18 golden stars, 14 glass baubles and 90 glints of glitter, which sink toward the floor as they fade. `TinselShower` draws all four in one instanced draw; the sound pops like a party cracker, runs a glockenspiel up an arpeggio as the stars fly out and shakes sleigh bells from where the tinsel is.

A party effect belongs to nothing. It plays at a `PartySite` (`lib/partySite.ts`): the point it bursts out of, its origin, the level direction it faces and the floor’s height under it. Whoever shows one stages a `PartyShow` (`lib/PartyShow.ts`) of it at a site with `effect.stage(site)`, ahead of time where it can, so its pipelines compile while it still draws nothing, adds the show’s `root` to the scene and brings it along frame by frame with `show.update(since, audio)`, the seconds since it burst out. Three things do:

- A fusion’s portal, for every party effect its ingredients contributed: an orb names one by its id (`effect: 'ghosts'`), or several, of which every game rolls one by its seed (`pickEffect`, `lib/effectChoice.ts`), like the Horror Orb’s `blood`, `eyes` and `tendrils`; the portal stages it as it opens and lets it burst out of its middle as the result flips out, staying open until it is over.
- The alchemy machine’s cannon, which stages the party effect of an orb it gave a new flavor and lets it burst out of its muzzle with the shot.
- Anything else, through `spawnPartyEffect(id, {position, rotation, floor}, {delay})` of the gallery’s actions (`#src/lib/gallery.ts`): it plays the effect at any point, facing the way `rotation` turns it around y (toward +z at 0, like a work’s on a wall), over the floor the world has there unless `floor` says otherwise, right away or after `delay` seconds. `#component/PartyEffects`, in every world’s scene, starts a party for it (`lib/parties.ts`) and draws it until a moment after it is over. `slopGallery.spawnPartyEffect` and the WebMCP tool `spawn_party_effect` offer the same to whoever drives the page from outside.

Every show draws sprites of its own, which build their node graphs as they first draw. `effect.prepareSprites()` makes sprites for a show yet to come, which whoever prepares them draws ahead, and the next `stage` takes them over, so that show builds nothing as it starts, like after the `load_orb` WebMCP tool prepared an orb’s effect (see the rendering readme’s preparations).

Effects lay everything out relative to their origin, as `PartyOffset`s: to the right of someone facing the site, up and out the way it faces. They call the upright plane through the origin their wall, whether or not one stands there, and the moment they start the burst. `extent(floor, since)` tells where an effect still reaches, which films use to keep it in view (`scripts/renderFusion.ts --emphasis party`).

To add a party effect, give it a folder with its class `<Id>Effect.ts` and add it to `index.ts`; `test/unit/party-effects.test.ts` and `test/browser/partyEffectSounds.ts` then check it with the others.
