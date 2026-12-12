import {create} from 'zustand'

/** a place at the front of the collection for a work brought in under the pause menu, empty until the work is there */
export type ArrivalPlace = {
  /** the work in it, once it arrived */
  id?: string
  key: string
}

type State = {
  /** how many files are dragged over the page under the pause menu, which the collection makes room for in front of everything */
  dragged: number
  /** the places at the front of the collection for the works brought in under this pause menu, the latest import first, each in the order of its files */
  places: ReadonlyArray<ArrivalPlace>
}

/** The works brought in under the pause menu, which lead its collection in the order they came, wherever they wait for the player, until the menu closes. */
export const useCollectionArrivals = create<State>(() => ({
  dragged: 0,
  places: [],
}))

let made = 0

/** Makes room in front of the collection for `count` works arriving together, in place of the files dragged in for them, and returns, for each, how to put the work with the id in its place, or to give up the place without one. A place takes one work at most. */
export function expectArrivals(count: number) {
  const keys = Array.from({length: count}, () => `arrival-${made++}`)
  useCollectionArrivals.setState(state => ({
    dragged: 0,
    places: [...keys.map(key => ({key})), ...state.places],
  }))
  return keys.map(key => (id?: string) => useCollectionArrivals.setState(state => {
    const index = state.places.findIndex(place => place.key === key && !place.id)
    if (index === -1) {
      return state
    }
    return {places: id ? state.places.with(index, {
      id,
      key,
    }) : state.places.toSpliced(index, 1)}
  }))
}

/** Lets the works brought in so far fall in with the others, once the pause menu closes. */
export function forgetArrivals() {
  useCollectionArrivals.setState({
    dragged: 0,
    places: [],
  })
}
