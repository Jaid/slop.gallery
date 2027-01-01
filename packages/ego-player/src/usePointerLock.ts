import {useThree} from '@react-three/fiber'
import {useEffect, useEffectEvent, useRef} from 'react'
import {PointerLockControls} from 'three/addons/controls/PointerLockControls.js'

export type EgoPointerLockOptions = {
  /** Whether a click on the canvas locks the pointer. Turn it off for an application that locks it itself. Default: true */
  lockOnClick?: boolean
  onLock?: () => void
  onUnlock?: () => void
  /** how fast the view turns, as a share of Three’s default */
  pointerSpeed?: number
}

/** Turns the camera while the pointer is locked to the canvas, by Three’s controls as the scene’s default ones, unless the options are false. Pointer events then hit what the middle of the view looks at, as a locked pointer stays where it was. Returns a ref to the controls. */
export default function usePointerLock(options: EgoPointerLockOptions | false) {
  const controlsRef = useRef<PointerLockControls>(null)
  const camera = useThree(state => state.camera)
  const canvas = useThree(state => state.renderer.domElement)
  const get = useThree(state => state.get)
  const set = useThree(state => state.set)
  const setEvents = useThree(state => state.setEvents)
  const invalidate = useThree(state => state.invalidate)
  const connected = options !== false
  const {lockOnClick = true, onLock, onUnlock} = options || {}
  const clicked = useEffectEvent(() => {
    if (lockOnClick) {
      controlsRef.current?.lock()
    }
  })
  const locked = useEffectEvent(() => onLock?.())
  const unlocked = useEffectEvent(() => onUnlock?.())
  useEffect(() => {
    if (!connected) {
      return
    }
    const {controls: previousControls, events: {compute}} = get()
    const controls = new PointerLockControls(camera, canvas)
    controls.addEventListener('change', () => invalidate())
    controls.addEventListener('lock', () => locked())
    controls.addEventListener('unlock', () => unlocked())
    const click = () => clicked()
    canvas.addEventListener('click', click)
    controlsRef.current = controls
    set({controls})
    setEvents({
      compute: (_event, state) => {
        state.pointer.set(0, 0)
        state.raycaster.setFromCamera(state.pointer, state.camera)
      },
    })
    return () => {
      setEvents({compute})
      set({controls: previousControls})
      controlsRef.current = null
      canvas.removeEventListener('click', click)
      controls.dispose()
    }
  }, [camera, canvas, connected, get, invalidate, set, setEvents])
  return controlsRef
}
