# Eye arrivals

Every time the curator’s eye pops in, the environment’s seed rolls a way for it to come out of the work it interprets, and as it vanishes, another for it to go back into it: an eye that came by Periscope may leave by Whirlpool. Each way has a sound of its own. The eye always breaks through the painting right behind where it floats, and the painting itself moves along, in its own colors.

| Arrival | Out of the painting | Back into it | Sounds |
|---|---|---|---|
| Liquid | The painting is wet paint. The eye breaks out dragging a neck of it along, which snaps back, splashes and sends waves through the picture. | It somersaults and dives in headfirst. The paint caves in, spouts back up and ripples out. | bloops, a splash and droplets |
| Canvas | Something presses against the canvas from behind, slips and pushes harder, until the eye snaps out and the canvas twangs. | It takes a run-up and rams the canvas, which dents, holds for a beat and lets it pop through. | creaks, then a drum’s skin |
| Periscope | The eye peeks out halfway, looks one way, then the other, ducks and pops out once the coast is clear. | It backs in without taking its eye off you, like Homer into the hedge, peeks out once more and sinks. | a plop, a sonar’s ping, a glug |
| Whirlpool | The picture winds up round a dark drain and the eye spirals out of it, spinning and growing, as it unwinds. | The drain opens. The eye circles it, rolling dizzily, shrinks and goes down, the picture closing with a gulp. | whirling water, a big glug |
| Eyelid | The painting itself opens an eye: it swells into a closed lid, peeks, blinks, opens wide and lets the eye out. | Still looking at you, the eye settles into the lid the painting opens for it, which shuts over it and smooths out. | a camera’s lens, a hologram powering down |

`choice.ts` rolls from a dedicated `['interpretation', 'arrival']` child of the environment seed, moving it on by one for every eye that pops in and by one for every eye that vanishes, so a seed always has the same sequence, whichever works they do so on. Every arrival is as likely as the others, the one before included. The order of `eyeArrivalIds` matters, as they roll by index. `?eye_arrival=whirlpool` asks for one every time, in and out, whatever the seed rolls.

`nextEyeArrival.ts` in `src/lib/gallery/interpretation` keeps one of each, which all gazes share, and hands out the next one the seed rolls. `Gaze` asks for one as its eye pops in and for one as it begins to vanish rather than as it is made, so a work that leaves its wall before either takes none for it, and tells each along with its moment, which `GazeSound` sounds it by. `GazeVisuals` has everything any arrival moves: the painting’s surface, droplets of paint and the cut that shows the eye between a pair of lids. All of it draws at a scale of 0 behind the loading screen, so its pipelines are warm by the first gaze, and nothing of it draws while the eye skims.

An arrival has no history. `appearing` and `vanishing` place the eye and tell the painting how to move by nothing but the seconds since they began, on an `ArrivalStage` that measures in the eye’s radii from where it breaks the image. It must end the pop-in and begin the vanishing with the eye exactly as the gaze has it at rest, the painting still, as any may follow any other. The eye may float past the work’s edges, so an exit has to line up with the picture before it goes in or it cuts through the frame. `stage.enter` does that, and `test/unit/eye-arrivals.test.ts` checks it for every arrival.

`breach` and `plunge` tell when the eye breaks out of the painting and when the painting has swallowed it. Each sound in `src/lib/audio/eyeArrivalVoices.ts` tells the same of itself, so it begins as late as it takes for both to fall together. The sounds keep their own length however long the eye takes.

To add an arrival, extend `base/EyeArrival.ts`, register the constructor in `index.ts`, append its ID to `choice.ts` and give it a sound in `eyeArrivalVoices.ts`.
