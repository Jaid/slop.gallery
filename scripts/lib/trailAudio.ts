import FusionSound from '#src/lib/audio/FusionSound.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'
import {trailWindow} from '#src/lib/gallery/fusion/trails/Trace.ts'

/** Render the game’s whirl without a room, the ingredient introductions or the landing chord. Fit the release to the video clock. */
export async function renderWhirl(ingredients: number, life: number, volume: number) {
  const timing = fusionTimingFor(ingredients)
  const {start, end} = trailWindow(timing)
  const sampleRate = 48_000
  const length = Math.round(life * sampleRate)
  const context = new OfflineAudioContext(2, length, sampleRate)
  const master = new GainNode(context, {gain: volume})
  // Allow the reverb to ring through the dissolve, then close it smoothly before the next loop.
  master.gain.setValueAtTime(volume, Math.max(0, life - 0.04))
  master.gain.linearRampToValueAtTime(0, life)
  master.connect(context.destination)
  const sound = new FusionSound({
    context,
    master,
  }, [0, 0, -2])
  sound.whirl(0, {
    ...timing,
    intro: timing.intro * life / (end - start),
  })
  const recording = await context.startRendering()
  const samples = new Float32Array(length * 2)
  const left = recording.getChannelData(0)
  const right = recording.getChannelData(1)
  for (let index = 0; index < length; index++) {
    samples[2 * index] = left[index]
    samples[2 * index + 1] = right[index]
  }
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
  return {
    sampleRate,
    channels: recording.numberOfChannels,
    data: bytes.toBase64(),
  }
}
