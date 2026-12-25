# procedural-audio

Sound effects synthesized with Web Audio from plain recipes: no recordings, no downloads, no generated assets. A recipe is a list of voices, each an oscillator or filtered noise with an envelope, and `playVoices` schedules it on any audio context, live or offline.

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

No dependencies but `math`. Recipes are data, so they can be built from game state, like a footstep from the walking speed and the ground, compared in tests and rendered into an `OfflineAudioContext` to measure them.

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

`ringBuffer(context, bodies, strikes, {peak?})` renders something that rings when struck, like a bell, a chime or a glass, into a buffer to play as often as needed. Every body has `modes`, each a resonator with its hertz, its level and the seconds it takes to die away by 60 dB, optionally a `click` (how loud and for how many seconds every strike knocks, a tick of bright noise) and a `pan`. `strikes` strike the bodies by index at a time and a strength. A body struck again while it still rings rings on with the new strike instead of starting over, which is what makes a bell rattled by its pellet sound like one bell. The buffer is mono unless a body is panned, lasts until the last mode has died away, and `peak` scales its loudest sample to a level.

```typescript
const bell = {
  modes: [[3200, 1, 0.6], [4544, 0.8, 0.45], [5856, 0.65, 0.35]],
  click: [0.4, 0.003],
} as const
const shake = ringBuffer(context, [bell], [[0, 0, 1], [0.02, 0, 0.6], [0.045, 0, 0.36]], {peak: 1})
```

At 48 kHz, rendering takes Chrome about a millisecond for every seven seconds the modes ring altogether, and the first few times several times as long, until it is compiled. Render a few variations ahead, a few at a time, and pick among them while playing.

## Helpers

- `atContextTime(context, time, callback)` calls back once the context’s own clock reaches a time and returns how to cancel it. Unlike a timer on the wall clock, it is on time for a context that renders slower or faster than real time, like an offline one, and waits with a suspended one. Use it for whatever has to happen once sound has rung out, like disconnecting nodes.
- `whiteNoise(context)` is a buffer of a few seconds of white noise shared by everything in a context, to loop or to start somewhere at random.
- `swayCurve(context, rate)` is a buffer of smooth random values from 0 to 1 that loops without a seam, with `rate` new targets per second, to modulate a level or a filter with. It holds `swaySampleRate` (3000) samples per second, the least Chromium allows, which its source interpolates up to the context’s rate, so building one takes a sixteenth of the work at 48 kHz.
