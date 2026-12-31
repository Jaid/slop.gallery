/** how close to half the sample rate a filter goes, as a share of the rate: beyond it, one of these blows up */
const highest = 0.49

/** A second-order filter whose frequency may move with every sample without a click, as it keeps running: feed it a sample at a time and read what it lets through of the `low`, the `band` or the `high` end, each at most as loud as it came in but for the peak a high `q` gives the outer two. */
export default class StateVariableFilter {
  /** the band around its frequency, as loud as it came in at the middle, the narrower the higher `q` */
  band = 0
  /** what lies above its frequency, falling off by 12 dB an octave below it */
  high = 0
  /** what lies below its frequency, falling off by 12 dB an octave above it */
  low = 0
  private readonly damping: number
  private heldBand = 0
  private heldLow = 0
  private readonly highest: number
  private readonly sampleRate: number

  /** By default, `q` makes the outer two as flat as they get. */
  constructor(sampleRate: number, q = Math.SQRT1_2) {
    this.sampleRate = sampleRate
    this.damping = 1 / q
    this.highest = sampleRate * highest
  }

  /** Takes in the next sample, tuned to `frequency` hertz, which it holds below half the sample rate, and returns itself with what comes out. */
  feed(input: number, frequency: number) {
    const {damping} = this
    const tuned = Math.tan(Math.PI * Math.min(frequency, this.highest) / this.sampleRate)
    const band = (this.heldBand + tuned * (input - this.heldLow)) / (1 + tuned * (tuned + damping))
    const low = this.heldLow + tuned * band
    this.heldBand = 2 * band - this.heldBand
    this.heldLow = 2 * low - this.heldLow
    this.band = band * damping
    this.low = low
    this.high = input - this.band - low
    return this
  }
}
