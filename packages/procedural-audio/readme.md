# procedural-audio

Sound effects and ambience synthesized with Web Audio: no recordings, no downloads, no generated assets.

- **Effects** are plain recipes, lists of voices, each an oscillator or filtered noise with an envelope, and `playVoices` schedules them on any audio context, live or offline.
- **[Ambience](#looping-ambience)** is a seeded `SoundLoop` that comes round without a seam, for as long as you like. A `LoopPlayer` plays, pauses, scrubs and rerolls it, and any stretch of it can be mixed into plain samples, like for a film.

```typescript
import playVoices, {noise, osc} from 'procedural-audio'

const context = new AudioContext
const output = {
  context,
  master: context.destination,
}

const knock = [
  osc(165, 0.16, 0.042, {endFrequency: 49}),
  noise(0.045, 0.02, {
    type: 'lowpass',
    frequency: 980,
    endFrequency: 320,
  }),
]

playVoices(output, knock)
```

Recipes are data, so they can be built from game state, like a footstep from the walking speed and the ground, compared in tests and rendered into an `OfflineAudioContext` to measure them.

## Voices

`osc(frequency, duration, volume, options?)` is a tone, a sine unless `type` says otherwise. `noise(duration, volume, filter, options?)` is white noise through a filter. Both rise within `attack` seconds (3 ms by default) and fall exponentially to silence by their end, which keeps even the shortest click free of pops.

| Field | Voices | Description |
| --- | --- | --- |
| `duration` | both | seconds from its onset to silence |
| `volume` | both | the peak of its envelope |
| `delay` | both | seconds after the recipe starts until it sets in |
| `attack` | both | seconds it takes to rise to its volume |
| `frequency`, `endFrequency` | tone | its pitch in hertz, and the pitch it glides to exponentially by its end |
| `type` | tone | the oscillator’s waveform |
| `filter` | both, required for noise | a biquad filter by `type`, `frequency` and `q`, which may glide to `endFrequency` |

`shiftVoices(voices, seconds)` delays a whole recipe, to string several into one playback, and `scaleVoices(voices, factor)` scales its volume. Both return a new recipe.

## Playing

`playVoices(output, voices, options?)` plays a recipe from now on into `output.master` and returns a playback.

| Option | Default | Description |
| --- | --- | --- |
| `seed` | `''` | what the recipe’s noise is made from: the same seed makes the same noise, sample by sample, and another one tells two sounds of the same recipe apart |
| `gain` | `1` | the level of the whole playback |
| `duration` | the recipe’s | fits the entire recipe, delays included, to this many seconds |
| `sustain` | `false` | holds the envelopes and loops the noise until the playback is stopped |
| `position` | none | where the sound is heard from; without one it plays right where the listener is |
| `hearing` | `{near: 2, far: 26}` | how far a positioned sound carries |
| `onEnded` | none | called once every voice has ended and the playback released its nodes |

The playback has `gain`, an `AudioParam` to automate, and `stop(fade?)`, which fades out within `fade` seconds, 0.025 by default. A playback owns all of its nodes and disconnects them once it has ended or was stopped. It never disconnects the output or touches the context.

## Sounds in space

With a `position`, a playback is heard through an HRTF panner at full level within `hearing.near` meters, fading linearly to silence at `hearing.far`. Distance takes the highs before it takes the level: a lowpass after the panner closes from 18 kHz nearby toward a muffled 2.2 kHz at the edge of hearing, quickly at first, by where the context’s listener stands as the sound starts.

```typescript
playVoices(output, knock, {
  seed: 'door',
  position: [4, 1, -2],
  hearing: {
    near: 2,
    far: 26,
  },
})
```

Move `context.listener` along with the camera, and positioned sounds are heard from there.

Something passing by moves while it sounds. `flybyPath(context, start, duration, {from, to, hearing})` is the way of whatever sounds along a straight flight from `from` to `to`, in meters from the listener (x to its right, y up, z behind it), from `start` for `duration` seconds in the context’s time, and `{at, hearing}` instead the way of a flight round any curve, `at(seconds)` telling where it is that far into it: a gain for its level by the distance, which takes whatever comes in as mono, as from one point, the same lowpass as a standing sound that far away, a stereo panner to the side it is on and a delay of the time its sound takes to get there, which raises its pitch while it comes closer and lowers it as it leaves. All four follow curves laid out once, so a flyby costs nothing per frame and ignores the context’s listener. Sound into `level` and connect `travel` to an output; `end` is when the last of the flight has reached the listener, `speedOfSound` the 343 m/s it takes. The pieces are exported for sounds of other kinds: `hearingPath(context, position, hearing, cutoff?)` makes the panner and its lowpass, `hearingShare(position, listener, hearing)` tells how far, 0–1, a listener is on a sound’s way from `near` to `far`, `absorptionCutoff(share)` the lowpass’ cutoff there, and `listenerPosition(context)` where the listener stands.

## Ringing bodies

`ringBuffer(context, bodies, strikes, {peak?})` renders something that rings when struck, like a bell, a chime or a glass, into a buffer to play as often as needed. Every body has `modes`, each a resonator with its hertz, its level, the seconds it takes to die away by 60 dB and optionally the time constant of its attack in seconds, for one that swells in like a rubbed bowl, optionally a `click` (how loud and for how many seconds every strike knocks, a tick of bright noise) and a `pan`. `strikes` strike the bodies by index at a time and a strength. A body struck again while it still rings rings on with the new strike instead of starting over, which is what makes a bell rattled by its pellet sound like one bell. The buffer is mono unless a body is panned, lasts until the last mode has died away or fades out at a given `duration`, and `peak` scales its loudest sample to a level. The knocks differ every time unless a `seed` makes them.

```typescript
const bell = {
  modes: [[3200, 1, 0.6], [4544, 0.8, 0.45], [5856, 0.65, 0.35]],
  click: [0.4, 0.003],
} as const
const shake = ringBuffer(context, [bell], [[0, 0, 1], [0.02, 0, 0.6], [0.045, 0, 0.36]], {peak: 1})
```

At 48 kHz, rendering takes Chrome about a millisecond for every seven seconds the modes ring altogether, and the first few times several times as long, until it is compiled. Render a few variations ahead, a few at a time, and pick among them while playing. `ring(sampleRate, bodies, strikes, options?)` returns the same as plain samples per channel, without an audio context, like in a worker.

## Looping ambience

A `SoundLoop` is ambience of a fixed length that comes round without a seam. Its notes lie on a circle, so whatever still rings at the end rings on over the beginning. Everything is rolled from its seed: the same one always gives the same take, sample by sample, and another one another take.

```typescript
import {LoopPlayer, SoundLoop} from 'procedural-audio'
import {glass, piano, stone, strings} from 'procedural-audio/instruments'

const loop = new SoundLoop({
  seed: 3831613537,
  duration: 28,
  instruments: {
    stone,
    strings,
    piano,
    glass,
  },
})
const levels = {
  stone: 0.45,
  strings: 0.35,
  piano: 0.8,
}

const player = new LoopPlayer({
  context,
  master: context.destination,
}, loop, {levels})
player.play()

levelSlider.oninput = () => player.setLevels({
  ...levels,
  glass: levelSlider.valueAsNumber,
})
timeline.oninput = () => player.seek(timeline.valueAsNumber)
await player.reroll()
console.log(player.loop.seed)
```

| Option | Default | Description |
| --- | --- | --- |
| `duration` | | the seconds it lasts, at least 1 |
| `instruments` | | what plays each part, by the name of the part, which belongs to what it rolls |
| `seed` | random | the take; `loop.seed` tells which one it was, to keep it |
| `id` | none | tells loops of the same seed apart |
| `root` | rolled, 100–156 Hz | the note everything is tuned to, to have several loops agree on a key |
| `sampleRate` | `48_000` | samples per second |
| `length` | from `duration` | the exact number of samples, for a film whose last frame runs over |

Making a loop only rolls its notes, which takes less than a millisecond. Each is rendered when it is first heard, or ahead with `prepare`. `levels` tell how loud each part is, 1 being as its instrument plays it. A part left out costs nothing and never changes what the others play.

| Member of `SoundLoop` | Description |
| --- | --- |
| `mix(levels, {start?, count?, stride?}?)` | samples for the left and the right ear, by default of the whole loop. Any stretch comes out the same as in one go, also across the seam, so a film can take it piece by piece. |
| `toBuffer(context, levels)` | the whole loop as an `AudioBuffer`, for a source with `loop` set, when nothing about it has to change while it plays |
| `prepare(levels, {signal?}?)` | renders everything heard at these levels in the background, letting frames through in between; `isPrepared(levels)` tells whether that is done |
| `peaks(levels, columns)` | how loud it gets in each of so many columns, to draw a waveform |
| `reroll(seed?)` | another take of the same loop |

It needs no audio context, so it also runs in a script. In a loop shorter than its longest notes, about 12 s, notes overlap themselves, which may make it noticeably louder or softer from take to take.

| Member of `LoopPlayer` | Description |
| --- | --- |
| `play()`, `pause()` | goes on from where it is, and stays there |
| `seek(seconds)` | jumps there, round either end, and is heard at once while playing, to scrub |
| `position` | the second that is heard now, by the context’s clock, to move a playhead or a picture along with |
| `setLevels(levels)` | glides there; a part turned up from silence joins in where the loop has got to |
| `setRate(rate)` | how many times as fast and as high it plays |
| `reroll(seed?)`, `swap(loop)` | plays on while the other take is prepared, then crosses over; resolves to whether it did, or gave way to a later one |
| `setLoop(loop, position?)` | crosses over right away |
| `dispose()` | falls silent and gives up whatever it still prepares |

Nothing of it clicks or holds up the page: parts whose notes are not rendered yet join as soon as they are. Call `loop.prepare(levels)` before playing to have them all from the start. The player never touches its output or the context, so a suspended context holds it where it is.

For a sound in the world that goes on forever and never repeats, like a fountain or the wind, use [ambience-emitter](../ambience-emitter) instead.

## Instruments

`procedural-audio/instruments` has eight, all soft, pitched and free of noise, so they go together in any combination: `stone` (large stones ringing slowly), `drone` (a deep, centered root and fifth), `strings`, `choir`, `bowls` (rubbed singing bowls), `piano` (sparse phrases on a felted one), `harp` (runs through the chord) and `glass` (a wet finger on a rim). Only those imported end up in a bundle.

An instrument is a function that places notes on a `Stage`:

```typescript
import type {Instrument} from 'procedural-audio/instruments'

import {SoundLoop} from 'procedural-audio'
import {pitched, register} from 'procedural-audio/instruments'

const chimes: Instrument = stage => {
  // one tone per pitch, rendered once it is heard
  const tone = pitched(frequency => stage.strike([
    {
      modes: [[frequency, 1, 5, 0.004], [frequency * 2.76, 0.3, 2, 0.002]],
    },
    {
      modes: [[frequency + 0.8, 0.5, 5, 0.004]],
      pan: -0.6,
    },
  ], 5, {peak: 0.1}))
  // a note about every 1.5 seconds, all around the loop
  stage.scatter(1.5, (random, time, gain) => {
    const note = random.makeChild('note').rollItem(stage.chord(time))
    stage.place(tone(register(stage.root * note, 520)), time, {
      gain,
      pan: random.makeChild('pan').rollRadius(0.7),
    })
  })
}

const loop = new SoundLoop({
  duration: 12,
  instruments: {chimes},
})
```

| Member of `Stage` | Description |
| --- | --- |
| `root`, `chord(time)` | the note everything is tuned to, in hertz, and the ratios to it that go together at that second. The chords come from a pentatonic scale in just intonation, so tails may overlap freely. |
| `scatter(spacing, play, options?)` | calls `play(random, time, gain, index)` for notes about `spacing` seconds apart, spread around the whole circle |
| `place(tone, time, {gain?, pan?}?)` | lets a tone sound; one near the end rings on over the beginning |
| `strike(bodies, duration, level)` | a tone of ringing bodies like those of `ringBuffer` |
| `section(section, duration, random, level)` | a tone of several players in unison, each with a pitch and a vibrato of their own |
| `tone(duration, render)` | a tone of any making |
| `random`, `duration`, `sampleRate` | the rolls all instruments share, the seconds the loop lasts and its rate |

A tone consists of layers with a `side` each, how far they sit from the note: positive ones lean outward, negative ones across, 1 being half the way between the ears. That gives a single note its width. Layers only differ in level between the ears, never in phase, so nothing cancels out in mono. The `level` of a tone holds for all of its layers together, either the `peak` of its loudest sample or the `rms` of a tone that swells up to its `crest`, a share of its length, and fades from there.

Roll everything from the `random` a note gets, or from children of `stage.random`, never from `Math.random()`, or the same seed gives another take.

## Helpers

- `atContextTime(context, time, callback)` calls back once the context’s own clock reaches a time and returns how to cancel it. Unlike a timer on the wall clock, it is on time for a context that renders slower or faster than real time, like an offline one, and waits with a suspended one. Use it for whatever has to happen once sound has rung out, like disconnecting nodes.
- `seededNoise(seed)` returns a function whose every call is the next sample of white noise from −1 to 1, always the same for the same seed.
- `whiteNoise(context)` is a buffer of a few seconds of white noise shared by everything in a context, to loop or to start somewhere at random.
- `swayCurve(context, rate)` is a buffer of smooth random values from 0 to 1 that loops without a seam, with `rate` new targets per second, to modulate a level or a filter with. It holds `swaySampleRate` (3000) samples per second, the least Chromium allows, which its source interpolates up to the context’s rate, so building one takes a sixteenth of the work at 48 kHz.
