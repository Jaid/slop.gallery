/** a bar of a narration’s spectrum: the frequencies in Hz it gathers, and the gain that brings their level to the bar’s height, which reaches the top at a level of 1 / gain */
export type NarrationBand = readonly [minimum: number, maximum: number, gain: number]

/** what the meter reads a band layout into: one narration’s levels, and the levels it hands out, the loudest of all narrations’ when it reads them together */
type Buffers = {
  levels: Float32Array<ArrayBuffer>
  measured: Float32Array<ArrayBuffer>
}

type Connection = {
  analyser: AnalyserNode
  disconnect: () => void
  /** whether the narration can be heard right now */
  sounding: () => boolean
}

/** five wide bands, grouped like the reference visualizer, all raised alike */
export const narrationBands: ReadonlyArray<NarrationBand> = [[20, 120, 2.4], [120, 500, 2.4], [500, 2000, 2.4], [2000, 6000, 2.4], [6000, 12_000, 2.4]]

/** Nine bands spread evenly over the octaves the narrators’ voices fill, from their lowest fundamentals at 140 Hz up to 6 kHz, above which their Opus at about 20 kbit/s keeps nothing. Speech grows quieter toward the treble, so each band gets a gain of its own, which brings the loudest tenth of its moments to the top: fitted on 28.11.2026 to the gallery’s recordings and a hundred Iris samples, played through an analyser set up like the meter’s and read every 80 ms like the bars. All bars move then, standing at about 40–85% of their height halfway through speech, at the top in 1–14% of its moments. */
export const fineNarrationBands: ReadonlyArray<NarrationBand> = [
  [140, 210, 2.5],
  [210, 320, 1.8],
  [320, 490, 1.8],
  [490, 740, 2],
  [740, 1100, 2.2],
  [1100, 1700, 2.3],
  [1700, 2600, 3.1],
  [2600, 4000, 3.7],
  [4000, 6000, 5.6],
]

/** RMS of the analyser’s normalized frequency magnitudes, grouped into `bands`. */
export function frequencyLevels(frequencies: Uint8Array, sampleRate: number, fftSize: number, bands = narrationBands, output = new Float32Array(bands.length)) {
  const binHz = sampleRate / fftSize
  for (const [band, [minimum, maximum]] of bands.entries()) {
    const first = Math.max(0, Math.ceil(minimum / binHz))
    const last = Math.min(frequencies.length, Math.ceil(maximum / binHz))
    let squares = 0
    for (let i = first; i < last; i++) {
      squares += (frequencies[i] / 255) ** 2
    }
    output[band] = last > first ? Math.sqrt(squares / (last - first)) : 0
  }
  return output
}

/** Analyses narration only. Each narrator instance retains its own meter while async voices overlap. */
export default class NarrationMeter {
  private readonly buffers = new WeakMap<ReadonlyArray<NarrationBand>, Buffers>
  private connections = new Map<string, Connection>
  private frequencies = new Uint8Array(1024)

  /** Routes a narration through its own analyser to `destination`: a media element, or the node its decoded audio leaves, which sounds whenever it plays. Returns the cleanup. */
  connect(instanceId: string, audio: AudioNode | HTMLAudioElement, context: BaseAudioContext, destination: AudioNode = context.destination) {
    const decoded = 'connect' in audio
    const source = decoded ? audio : (context as AudioContext).createMediaElementSource(audio)
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0.72
    analyser.minDecibels = -90
    analyser.maxDecibels = -10
    source.connect(analyser)
    analyser.connect(destination)
    const connection = {
      analyser,
      sounding: decoded ? () => true : () => !(audio.paused || audio.ended || audio.muted || audio.volume === 0),
      disconnect: () => {
        source.disconnect()
        analyser.disconnect()
      },
    }
    this.connections.get(instanceId)?.disconnect()
    this.connections.set(instanceId, connection)
    return () => {
      if (this.connections.get(instanceId) !== connection) {
        return
      }
      this.connections.delete(instanceId)
      connection.disconnect()
    }
  }

  /** The levels of `bands` in one narration, or the loudest of every narration’s without `instanceId`. The buffer is reused by the next read with the same bands. */
  read(instanceId?: string, bands = narrationBands) {
    let buffers = this.buffers.get(bands)
    if (!buffers) {
      buffers = {
        levels: new Float32Array(bands.length),
        measured: new Float32Array(bands.length),
      }
      this.buffers.set(bands, buffers)
    }
    buffers.levels.fill(0)
    if (instanceId) {
      const connection = this.connections.get(instanceId)
      if (connection) {
        this.measure(connection, bands, buffers)
      }
      return buffers.levels
    }
    for (const connection of this.connections.values()) {
      this.measure(connection, bands, buffers, true)
    }
    return buffers.levels
  }

  private measure({analyser, sounding}: Connection, bands: ReadonlyArray<NarrationBand>, {levels, measured}: Buffers, merge = false) {
    if (!sounding() || analyser.context.state !== 'running') {
      return
    }
    analyser.getByteFrequencyData(this.frequencies)
    frequencyLevels(this.frequencies, analyser.context.sampleRate, analyser.fftSize, bands, measured)
    if (!merge) {
      levels.set(measured)
      return
    }
    for (let band = 0; band < levels.length; band++) {
      levels[band] = Math.max(levels[band], measured[band])
    }
  }
}

export const narrationMeter = new NarrationMeter
