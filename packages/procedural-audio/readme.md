# procedural-audio

Sound effects and ambience synthesized on the fly: no recordings, no downloads, no generated assets. There are three ways to make sound:

- **[Recipes](#voices)** are plain lists of voices, each an oscillator or filtered noise with an envelope, which Web Audio plays live.
- **[Canvases](#canvases)** are samples to draw any sound onto offline, voice by voice, where Web Audio’s nodes aren’t enough.
- **[Ambience](#looping-ambience)** is a seeded `SoundLoop`, laid out by [instruments](#instruments), that comes round without a seam.

And three ways to use it:

| Output | How |
| --- | --- |
| played in the browser, once or looped | `playVoices` for a recipe, `toBuffer(context)` of a canvas or a loop for an `AudioBufferSourceNode`; whatever has ended lets go of its nodes |
| played with a transport, like in a video editor | [`LoopPlayer`](#playing-with-a-transport), which pauses, scrubs, slows down and speeds up without a click, by a position to move the picture along with |
| written to a file | [`mix`](#writing-files) of a loop, piece by piece, or `channels` of a canvas; neither needs an audio context, so both also run in a worker or a script |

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

## Canvases

A `Canvas` is a stretch of silence, stereo or mono, to play voices onto offline. Unlike the nodes of Web Audio, its oscillators can compute anything, sample by sample, and with a `seed`, it comes out the same every time.

```typescript
import {Canvas, highPass, saw} from 'procedural-audio'

const hit = new Canvas({
  length: 48_000,
  origin: 0.25,
  seed: 'hit',
})
// wind rising up to time zero, a quarter of a second in
hit.air({
  at: -0.25,
  attack: 0.24,
  frequency: 300,
  end: 4000,
  gain: 0.4,
  length: 0.25,
  pan: [-0.8, 0.2],
}, 1.2)
// a saw that falls by two octaves, driven into a limit
hit.bus(own => own.wave({
  at: 0,
  attack: 0.002,
  frequency: 220,
  end: 55,
  gain: 2,
  length: 0.7,
}, (phase, t, time, frequency) => saw(phase, 18, 12 * (1 - t) + 1, frequency / own.sampleRate)), () => {
  const cut = highPass(hit.sampleRate, 28)
  return sample => 0.5 * cut(Math.tanh(sample))
})

const source = new AudioBufferSourceNode(context, {buffer: hit.toBuffer(context)})
source.connect(context.destination)
source.start()
```

| Option | Default | Description |
| --- | --- | --- |
| `length` | | the samples it lasts |
| `sampleRate` | `48_000` | samples per second |
| `origin` | `0` | seconds from its start to time zero, which every voice counts from |
| `mono` | `false` | whether it has a single channel, which leaves out every pan |
| `loop` | `false` | whether whatever rings on past its end does so at its beginning |
| `seed` | random | the same one rolls the same noise |
| `random` | by the `seed` | a function to roll with instead, from 0 up to 1 |

| Member | Description |
| --- | --- |
| `tone(voice)` | a sine with any `partials`, or one that `fm` modulates |
| `air(voice, q)` | noise through a band that moves along with the voice’s frequency |
| `wave(voice, oscillator)` | an oscillator of any making, called with its phase in radians, how far the voice has come from 0 to 1, the seconds since its onset and the hertz it has got to |
| `bus(play, chain)` | plays onto a canvas of its own first, which joins this one through effects. `chain` makes them for each channel, a function from sample to sample. |
| `through(chain)` | runs all that has played so far through effects |
| `left`, `right`, `channels` | the samples |
| `toBuffer(context)` | the same as an `AudioBuffer` |

A voice has an onset `at`, a `length`, an `attack`, a `gain` and a `frequency`, which glides to its `end` along a `bend`, and it dies away by as many e-folds as its `release`, 5 by default. Its `pan` may be a pair to move between. Voices end in silence, unless one `rings`: that goes on past its length at the pace it dies away with.

A canvas pans by `√(½(1 ∓ pan))`, a `SoundLoop` by the sine and the cosine of an angle. Both keep the power the same and agree on the middle and either side, but in between, a loop’s notes sit a little farther out at the same pan.

`saw(phase, partials, bright, pitch?)` is a sawtooth, whose upper partials are dampened from the `bright`th on. Given its pitch as a share of the sample rate, it leaves out partials the rate has no room for, which would come back as wrong notes. `lowPass(sampleRate, frequency)` and `highPass(sampleRate, frequency)` are effects of a single pole. `new StateVariableFilter(sampleRate, q)` falls off twice as steeply and may move with every sample: `filter.feed(sample, frequency)` returns it with its `low`, `band` and `high` end.

For each second it sounds, a voice takes about 4 to 10 ms to draw, so draw long or dense canvases in a worker.

### Canvases that loop

With `loop`, a canvas is a circle, so there is no seam as long as what never stops comes back to where it began:

```typescript
import {Canvas, SampleLoop, StateVariableFilter} from 'procedural-audio'

const engine = new Canvas({
  length: 6 * 48_000,
  loop: true,
  seed: 'engine',
})
const breath = engine.wander(1.5)
const hertz = engine.tune(110)
engine.hold(time => [0.2 * (0.5 + 0.5 * breath(time)) * Math.sin(2 * Math.PI * hertz * time), 0])
engine.bed(1.1, time => [400 + 900 * breath(time), 0.1, 0.3])
engine.through(() => {
  const filter = new StateVariableFilter(engine.sampleRate)
  return sample => filter.feed(sample, 2400).low
})
const loop = new SampleLoop(engine.channels)
```

| Member | Description |
| --- | --- |
| `hold(sample)` | a sound that never stops. `sample` tells its value and its pan by the second. |
| `bed(q, shape)` | noise that never stops, the same every time round. `shape` tells the hertz of its band, its gain and its pan by the second. |
| `tune(frequency)` | the nearest frequency that has come back to where it began by the end |
| `wander(rate, peaky?)` | a share from 0 to 1 by the second, which wanders to another about `rate` times a second and comes back as well |

Effects and filters go round once, for at least a second, before what they make of it counts, so they have settled by the seam. An effect that rings on for longer than that, like a long reverberation, needs a canvas as long as it does.

## Loudness

`measureLoudness(channels, sampleRate, {window?, step?, loop?}?)` tells how loud samples are to the ear, in LUFS, every `step` seconds (0.1 by default) over the `window` before (0.4 by default, which meters call momentary), at any sample rate and weighted like by ffmpeg’s `ebur128`. What lies before the samples counts as silence, so short sounds aren’t overrated, and a `loop` is measured as it sounds once it has gone round. The loudest of all is the maximum. Silence is `-Infinity`.

```typescript
import {measureLoudness} from 'procedural-audio'

const loudest = Math.max(...measureLoudness(hit.channels, hit.sampleRate))
const gain = 10 ** ((-20 - loudest) / 20)
```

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

It needs no audio context. In a loop shorter than its longest notes, about 12 s, notes overlap themselves, which may make it noticeably louder or softer from take to take.

| Member of `SoundLoop` | Description |
| --- | --- |
| `mix(levels, {start?, count?, stride?}?)` | samples for the left and the right ear, by default of the whole loop. Any stretch comes out the same as in one go, also across the seam, so a film can take it piece by piece. |
| `toBuffer(context, levels)` | the whole loop as an `AudioBuffer`, for a source with `loop` set, when nothing about it has to change while it plays |
| `prepare(levels, {signal?}?)` | renders everything heard at these levels in the background, letting frames through in between; `isPrepared(levels)` tells whether that is done |
| `peaks(levels, columns)` | how loud it gets in each of so many columns, to draw a waveform |
| `reroll(seed?)` | another take of the same loop |

### Finished samples

A `SampleLoop` makes a loop of anything there already is: the `AudioBuffer` of a recording, or plain samples, one channel or two, like a canvas’ `channels`. It has a single part, `sound`, and mixes and plays like a `SoundLoop`.

```typescript
import {SampleLoop} from 'procedural-audio'

const chorus = new SampleLoop(recording, {
  start: 41.2,
  end: 63.9,
})
```

With `start` or `end`, in seconds, it is a stretch of them, whose join would click. So over the last `fade` seconds, 0.01 by default, it crosses over to what leads up to its beginning, or, where nothing does, begins with what follows its end. If there is neither, both ends fade to silence. It lasts exactly as long as asked. The whole of the samples is taken to come round by itself, unless it is given a `fade` as well. Plain samples are at 48 kHz unless `sampleRate` says otherwise.

A stretch of a `SoundLoop` can’t be looped, as that would cut off its tails. Make a shorter one instead.

For any other source, extend `Loop`.

### Playing with a transport

A `LoopPlayer` plays any of them:

```typescript
levelSlider.oninput = () => player.setLevels({
  ...levels,
  glass: levelSlider.valueAsNumber,
})
timeline.oninput = () => player.seek(timeline.valueAsNumber)
// winds down to half the speed within a second, slowly at first
player.setRate(0.5, {
  seconds: 1,
  ease: share => share ** 2,
})
// another take, once it is ready
await player.swap(player.loop.reroll())
console.log(player.loop.seed)
```

| Member of `LoopPlayer` | Description |
| --- | --- |
| `play()`, `pause()` | goes on from where it is, and stays there |
| `prepare({signal?}?)` | mixes everything heard at its levels ahead, so all of it is there as soon as it plays |
| `seek(seconds)` | jumps there, round either end, and is heard at once while playing, to scrub |
| `position` | the second that is heard now, by the context’s clock and through any glide, to move a playhead or a picture along with |
| `setRate(rate, {seconds?, ease?}?)` | how many times as fast and as high it plays, at once or gliding there evenly in pitch, from wherever another glide has got to |
| `rate` | how fast it plays now |
| `setLevels(levels)` | glides there; a part turned up from silence joins in where the loop has got to |
| `swap(loop)` | plays on while the other loop is prepared, then crosses over; resolves to whether it did, or gave way to a later one |
| `setLoop(loop, position?)` | crosses over right away |
| `dispose()` | falls silent and gives up whatever it still prepares |

Nothing of it clicks or holds up the page. A part is mixed as a whole when it is first heard, a few milliseconds at a time between frames, and joins once it is: for 28 seconds, that takes Chrome 20 to 140 ms of work, on top of rendering its notes. Await `player.prepare()` before playing to have all of them from the start. `loop.prepare(levels)` alone only renders the notes.

The player keeps what it has mixed until it changes to another loop, so seeking costs next to nothing, but memory: 23 mb for every minute of every part at 48 kHz, or 11 mb for 28 seconds. While it swaps, it holds both loops. It never touches its output or the context, so a suspended context holds it where it is.

### Writing files

Any stretch of a loop comes out the same as in one go, so a file can be written piece by piece, next to the picture of a film or in a script. The loudness of a mix is best measured as a whole, since every part adds to it:

```typescript
const loudness = Math.max(...measureLoudness(loop.mix(levels), loop.sampleRate, {loop: true}))
const volume = 10 ** ((-23 - loudness) / 20)
for (let start = 0; start < loop.length; start += loop.sampleRate) {
  const [left, right] = loop.mix({
    stone: levels.stone * volume,
    strings: levels.strings * volume,
    piano: levels.piano * volume,
  }, {
    start,
    count: Math.min(loop.sampleRate, loop.length - start),
  })
  await encoder.write(left, right)
}
```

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
| `tune(frequency)` | the nearest frequency that goes through whole cycles in the loop |
| `random`, `duration`, `sampleRate` | the rolls all instruments share, the seconds the loop lasts and its rate |
| `length` | the exact number of samples the loop lasts |

A tone consists of layers with a `side` each, how far they sit from the note: positive ones lean outward, negative ones across, 1 being half the way between the ears. That gives a single note its width. Layers only differ in level between the ears, never in phase, so nothing cancels out in mono. The `level` of a tone holds for all of its layers together: the `peak` of its loudest sample, the `rms` of a tone that swells up to its `crest`, a share of its length, and fades from there, or its `lufs`, the loudest 400 ms as the ear hears them, which makes tones of any pitch equally loud. Layers that sit apart are a little louder or softer than that in stereo.

A canvas makes tones that ringing bodies and sections can’t, in mono, as its layers are what gives a tone its width:

```typescript
import type {Instrument} from 'procedural-audio/instruments'

import {Canvas} from 'procedural-audio'
import {levelLayers} from 'procedural-audio/instruments'

const buzz: Instrument = stage => {
  const {length, root, sampleRate} = stage
  // as long as the loop, so it never stops
  const hum = stage.tone(length / sampleRate, () => {
    const canvas = new Canvas({
      length,
      loop: true,
      mono: true,
      sampleRate,
    })
    const hertz = stage.tune(root)
    canvas.hold(time => [Math.tanh(3 * Math.sin(2 * Math.PI * hertz * time)), 0])
    return levelLayers([{samples: canvas.left}], {lufs: -34}, sampleRate)
  })
  stage.place(hum, 0)
}
```

A tone that never stops needs exactly `stage.length` samples. Counting them from the `duration` may give one more, which clicks. In a loop shorter than its notes, long ones overlap themselves and, at any frequency but those that `tune` returns, partly cancel out, more or less from take to take. The instruments here don’t tune theirs, as that would change every take there is.

`prepare` only gives way to the page between tones, so a tone that takes long to render holds up a frame. Keep those short, or draw them in a worker and let the instrument only hand them over.

Roll everything from the `random` a note gets, or from children of `stage.random`, never from `Math.random()`, or the same seed gives another take. A canvas takes one of those rolls as its `seed`, like `String(random.roll())`.

## Helpers

- `atContextTime(context, time, callback)` calls back once the context’s own clock reaches a time and returns how to cancel it. Unlike a timer on the wall clock, it is on time for a context that renders slower or faster than real time, like an offline one, and waits with a suspended one. Use it for whatever has to happen once sound has rung out, like disconnecting nodes.
- `seededNoise(seed)` returns a function whose every call is the next sample of white noise from −1 to 1, always the same for the same seed.
- `whiteNoise(context)` is a buffer of a few seconds of white noise shared by everything in a context, to loop or to start somewhere at random.
- `swayCurve(context, rate)` is a buffer of smooth random values from 0 to 1 that loops without a seam, with `rate` new targets per second, to modulate a level or a filter with. It holds `swaySampleRate` (3000) samples per second, the least Chromium allows, which its source interpolates up to the context’s rate, so building one takes a sixteenth of the work at 48 kHz.
