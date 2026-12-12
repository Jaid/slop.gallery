/**
 * Things made ahead for whoever needs one next, like the visuals of a portal a preparation drew while the scene had time, so the next portal opening builds nothing of its own.
 * Each one goes to one taker, oldest first.
 */
export default class Spares<Spare> {
  readonly #kept = new Map<Spare, (() => void) | undefined>

  /** how many are kept, untaken */
  get size() {
    return this.#kept.size
  }

  /** Whether `spare` is still kept, untaken. */
  has(spare: Spare) {
    return this.#kept.has(spare)
  }

  /** Keeps `spare` for whoever takes one next, telling its preparation to let go at handoff. */
  put(spare: Spare, taken?: () => void) {
    this.#kept.set(spare, taken)
  }

  /** Whether one that `fits` is kept, untaken. */
  some(fits: (spare: Spare) => boolean = () => true) {
    return this.#kept.keys().some(fits)
  }

  /** The oldest spare kept that `fits`, which nobody else takes anymore, or undefined without one. */
  take(fits: (spare: Spare) => boolean = () => true) {
    for (const [spare, taken] of this.#kept) {
      if (fits(spare)) {
        this.#kept.delete(spare)
        taken?.()
        return spare
      }
    }
  }
}
