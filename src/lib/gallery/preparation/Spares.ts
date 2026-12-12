/**
 * Things made ahead for whoever needs one next, like the visuals of a portal a preparation drew while the scene had time, so the next portal opening builds nothing of its own.
 * Each one goes to one taker, oldest first.
 */
export default class Spares<Spare> {
  readonly #kept: Array<Spare> = []

  /** how many are kept, untaken */
  get size() {
    return this.#kept.length
  }

  /** Whether `spare` is still kept, untaken. */
  has(spare: Spare) {
    return this.#kept.includes(spare)
  }

  /** Keeps `spare` for whoever takes one next. */
  put(spare: Spare) {
    this.#kept.push(spare)
  }

  /** Whether one that `fits` is kept, untaken. */
  some(fits: (spare: Spare) => boolean = () => true) {
    return this.#kept.some(fits)
  }

  /** The oldest spare kept that `fits`, which nobody else takes anymore, or undefined without one. */
  take(fits: (spare: Spare) => boolean = () => true) {
    const index = this.#kept.findIndex(fits)
    return index === -1 ? undefined : this.#kept.splice(index, 1)[0]
  }
}
