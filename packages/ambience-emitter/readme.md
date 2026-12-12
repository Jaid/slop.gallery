# ambience-emitter

Endlessly looping ambient sounds, synthesized live with Web Audio: a fountain, a log fire, wind through a gate, the hum of a machine. Nothing is recorded or downloaded, and no two minutes sound the same.

A sound is a class that declares what it is made of: beds of filtered noise and held tones whose levels sway at random, and one-shots like drops, crackles and moans scattered over time.

```typescript
import type {NoiseBed, Range} from 'ambience-emitter'

import AmbienceEmitter from 'ambience-emitter'

const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 1300,
    stages: 2,
    volume: 0.035,
    sway: [3, 0.35],
    drift: [0.6, 450],
  },
]
const drops = {
  rate: 30,
  frequency: [450, 3200] as Range,
  duration: [0.012, 0.045] as Range,
}

class Fountain extends AmbienceEmitter {
  constructor() {
    super({
      id: 'fountain',
      title: 'Fountain',
      position: [0, 3, 0],
      hearing: {
        near: 1,
        far: 21,
      },
      gain: 0.3,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override schedule(from: number, until: number) {
    for (const time of this.scatter(drops.rate, from, until)) {
      const frequency = this.vary(drops.frequency)
      this.chirp(time, this.vary(drops.duration), 0.03, frequency, frequency * 1.5)
    }
  }
}
```

```typescript
const context = new AudioContext
const fountain = new Fountain

fountain.start({
  context,
  master: context.destination,
})
```

It builds on [procedural-audio](../procedural-audio), whose `AudioOutput` it sounds on.

## AmbienceLoop

`AmbienceLoop` is the sound itself, centered on its output, for ambience that is everywhere, like the mood of a room. Constructing one is silent.

| Member | Description |
| --- | --- |
| `start(output, smoothing?)` | builds its graph on the output and fades in; does nothing while already playing |
| `stop(fade?)` | fades out and releases every node once it has rung out |
| `setLevel(level, smoothing?)` | how loud it sounds, 0–1 of its `gain`; kept while stopped, for the next start |
| `playing` | whether it is started |
| `id`, `title`, `gain` | what the constructor got |

Subclasses override what it is made of:

- `beds`: looping noise through a filter (`filter`, `frequency`, `q`). `stages` chains identical filters, each steepening the slope by 12 dB per octave, `sway` is how fast (per second) and how deep (0–1) its level sways along a smooth random curve, and `drift` how fast and how far up (in cents) its filter wanders, so a narrow band moves like wind instead of standing like a whistle.
- `tones`: held oscillators, optionally doubled `beat` hertz higher so the two beat against each other, with the same `sway`.
- `schedule(from, until)`: called for one window of the context’s time after the other, a quarter of a second ahead, to place the one-shots that fall into it.
- `route(level, context)`: connects the loop’s level toward the output and returns the last node before it, straight through by default, like through a reverb of its own.

Within `schedule`, `scatter(rate, from, until)` yields random times averaging `rate` per second, a Poisson process, which has no memory, so windows need no shared state. `vary(range)` is a random value within a range. The one-shots are `chirp` (a sine sweeping as it decays, like a drop), `burst` (band-passed noise, like a crackle, or a breath with a long attack), `swell` (a tone that rises slowly and dies away while gliding, optionally with vibrato, like a moan or a whistle), `sweep` (noise through a filter whose tuning and level follow curves over its duration, like a gust swelling and falling as it blows past) and `sample` (a buffer played once at a volume and a rate, like one rendered ahead with `ringBuffer` of procedural-audio, in the loop’s `context`). A swell with a `release` holds its volume until that many seconds before its end instead, like a held note.

Whatever those can’t do, a subclass builds itself: `play(source, start, duration, volume, options)` sounds any source made in the loop’s `context` through the same envelope, optionally `through` nodes of its own, and releases it once it has ended.

```typescript
class Murmur extends AmbienceLoop {
  /** A syllable behind a wall: a buzz heard only through one formant. */
  private syllable(time: number) {
    const buzz = new OscillatorNode(this.context, {
      type: 'sawtooth',
      frequency: 120,
    })
    const formant = new BiquadFilterNode(this.context, {
      type: 'bandpass',
      frequency: 700,
      Q: 6,
    })
    buzz.connect(formant)
    this.play(buzz, time, 0.25, 0.02, {
      attack: 0.04,
      release: 0.08,
      through: formant,
    })
  }
}
```

`flyby(start, duration, course)` sends something past the listener, like a bird overhead, in a straight line or round any curve (see `flybyPath` of procedural-audio for both), and returns `OneShots` with the same one-shots, which sound from wherever it is by then: louder as it comes closer, the air taking their highs with the distance, crossing from one ear to the other and falling in pitch as it passes (see `flybyPath` of procedural-audio). A loop that keeps a flyby across windows forgets it on `stop`, since its one-shots belong to the graph that just stopped.

```typescript
protected override schedule(from: number, until: number) {
  for (const time of this.scatter(1 / 20, from, until)) {
    const crow = this.flyby(time, 6, {
      from: [-60, 15, -10],
      to: [60, 15, -10],
      hearing: {
        near: 10,
        far: 70,
      },
    })
    crow.swell(time + 2.5, 0.4, 0.05, 900, {endFrequency: 700})
  }
}
```

`OneShots` is exported too, for one-shots into a node of your own.

## AmbienceEmitter

`AmbienceEmitter` is a loop at a `position`, heard through an HRTF panner at full level within `hearing.near` meters and fading linearly to silence at `hearing.far`. The farther away the listener, the more of its highs the air takes, so a fountain far away softens into a distant wash instead of hissing like one at arm’s length.

Tell it where the listener is whenever that changes, like every frame. A listener standing still schedules nothing.

```typescript
fountain.hear([camera.x, camera.y, camera.z], {room: 'lobby'})
```

| Member | Description |
| --- | --- |
| `hear(listener, options?)` | muffles it by the listener’s distance and, given the listener’s `room`, disables it outside its rooms; with `fading: false` both follow at once instead of gliding, like after a teleport |
| `strengthAt(listener, room?)` | how loud it reaches a listener there, 0–1, for debug views |
| `isInside(room)` | whether it sounds in that room |
| `position`, `hearing`, `rooms` | what the constructor got |

`rooms` are the IDs of the places an emitter sounds in. While the listener is anywhere else, it fades to silence, which keeps a fire from being heard through a wall. Without `rooms` it sounds everywhere, and without a `room` given to `hear` it stays as it is. The panner itself reads the listener from the context, so move `context.listener` along with the camera too.
