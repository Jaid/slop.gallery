import toBuffer from '../../toBuffer.ts'

/** how loud each part sounds, 1 being as it is; a part left out or at 0 is silent and costs nothing */
export type Levels<Part extends string = string> = Readonly<Partial<Record<Part, number>>>
export type MixOptions = {
  /** samples to mix, by default the whole loop */
  count?: number
  /** the sample to start at, 0 by default; it may be negative or lie beyond the end, as the loop goes round */
  start?: number
  /** takes only every so many samples, for a rough look */
  stride?: number
}
export type PrepareOptions = {signal?: AbortSignal}

/** Sound of one or several parts that comes round without a seam, any stretch of which can be mixed on its own: what a `LoopPlayer` plays and a file is written from. */
export default abstract class Loop<Part extends string = string> {
  /** the samples it lasts */
  abstract readonly length: number
  abstract readonly parts: ReadonlyArray<Part>
  abstract readonly sampleRate: number

  protected heard(levels: Levels<Part>) {
    return this.parts.filter(part => levels[part])
  }

  /** Whether everything heard at `levels` is ready to be mixed without rendering anything first. */
  abstract isPrepared(levels: Levels<Part>): boolean

  /** Mixes a stretch of the loop into samples for the left and the right ear, sample by sample the same as in one go. */
  abstract mix(levels: Levels<Part>, options?: MixOptions): [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>]

  /** How loud the loop gets in each of `columns` equal stretches, 0–1, to draw its waveform. */
  peaks(levels: Levels<Part>, columns: number) {
    const stride = Math.max(1, Math.floor(this.length / (columns * 96)))
    const [left, right] = this.mix(levels, {
      count: Math.ceil(this.length / stride),
      stride,
    })
    const peaks = new Float32Array(columns)
    for (const [index, element] of left.entries()) {
      const column = Math.floor(index * stride * columns / this.length)
      peaks[column] = Math.max(peaks[column], Math.abs(element), Math.abs(right[index]))
    }
    return peaks
  }

  /** Renders everything heard at `levels` ahead, giving the page a turn in between. */
  abstract prepare(levels: Levels<Part>, options?: PrepareOptions): Promise<void>

  /** The whole loop as a stereo buffer of `context`, for a source with `loop` set. */
  toBuffer(context: BaseAudioContext, levels: Levels<Part>) {
    return toBuffer(context, this.mix(levels), this.sampleRate)
  }
}
