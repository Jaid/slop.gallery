import {loadWood} from 'wood-materials'

import {trackLoadingPromise} from '../loadingItems.ts'

/** Has the textures every wood looks its grain up in made while the world loads, a loading item until they are there. */
export default function preloadWood() {
  trackLoadingPromise('wood', loadWood()).catch((error: unknown) => {
    console.warn('The textures of wood could not be made, so it stays plain.', error)
  })
}
