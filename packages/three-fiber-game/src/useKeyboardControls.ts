import {createContext, use} from 'react'

export const KeyboardContext = createContext<(() => Readonly<Record<string, boolean>>) | null>(null)

/** A stable function that reads which actions of the surrounding `Game`’s `controls` are active right now, without rendering when they change. */
export default function useKeyboardControls<Actions extends string = string>() {
  const read = use(KeyboardContext)
  if (!read) {
    throw new Error('three-fiber-game: useKeyboardControls needs a Game with controls around it.')
  }
  return read as () => Readonly<Record<Actions, boolean>>
}
