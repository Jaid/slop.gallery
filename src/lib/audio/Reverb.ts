/** A shared impulse response, but a separate convolver for each sound so their tails never mix. Loading the impulse into the node can itself take a frame. */
export default class Reverb {
  private spare?: ConvolverNode

  constructor(private readonly context: BaseAudioContext, private readonly buffer: AudioBuffer) {}

  /** Keep one unconnected node ready for the next sound. */
  prepare() {
    return this.spare ??= new ConvolverNode(this.context, {buffer: this.buffer})
  }

  take() {
    const node = this.prepare()
    this.spare = undefined
    return node
  }
}
