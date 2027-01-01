/** action names to the key or keys that hold them, each a `KeyboardEvent.code` like `KeyW` */
export type Controls<Actions extends string = string> = Readonly<Record<Actions, ReadonlyArray<string> | string>>

/** Which actions of the controls are active: those with at least one of their keys held down. */
export default class KeyboardState {
  /** A snapshot of every action, which later key presses leave as it is. */
  readonly read = () => this.actions
  private actions: Readonly<Record<string, boolean>> = {}
  private controls: Controls

  private readonly held = new Set<string>

  constructor(controls: Controls) {
    this.controls = controls
    this.update()
  }

  configure(controls: Controls) {
    this.controls = controls
    this.update()
  }

  /** Follows the keyboard until the returned function is called. That releases every key, as does the window losing the focus, after which no keyup would arrive. */
  connect() {
    const down = ({code}: KeyboardEvent) => {
      if (!this.held.has(code)) {
        this.held.add(code)
        this.update()
      }
    }
    const up = ({code}: KeyboardEvent) => {
      if (this.held.delete(code)) {
        this.update()
      }
    }
    const release = () => {
      this.held.clear()
      this.update()
    }
    globalThis.addEventListener('keydown', down)
    globalThis.addEventListener('keyup', up)
    globalThis.addEventListener('blur', release)
    return () => {
      globalThis.removeEventListener('keydown', down)
      globalThis.removeEventListener('keyup', up)
      globalThis.removeEventListener('blur', release)
      release()
    }
  }

  private update() {
    this.actions = Object.fromEntries(Object.entries(this.controls).map(([action, keys]) => [action, (typeof keys === 'string' ? [keys] : keys).some(key => this.held.has(key))]))
  }
}
