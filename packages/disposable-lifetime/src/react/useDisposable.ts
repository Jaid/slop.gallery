import type {DisposableResource} from '../disposeResource.ts'

import {useEffect, useRef} from 'react'

import disposeResource from '../disposeResource.ts'

/**
 * Disposes the resource once the component unmounts or gets another one. StrictMode effect replay is not a final unmount.
 * Every resource takes exactly one owner: a second one would not keep it alive after the first unmounts.
 * Being hidden by `<Activity>` counts as unmounting, so a component shown again is left with a disposed resource.
 */
export default function useDisposable<T extends DisposableResource | undefined>(resource: T) {
  const held = useRef<T>(undefined)
  useEffect(() => {
    held.current = resource
    return () => {
      held.current = undefined
      // An effect replay takes the resource back before this runs.
      queueMicrotask(() => {
        if (resource !== undefined && held.current !== resource) {
          disposeResource(resource)
        }
      })
    }
  }, [resource])
  return resource
}
