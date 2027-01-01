import type {EgoPointerLockOptions} from '../src/main.ts'
import type {RootState} from '@react-three/fiber'

import {expect, mock, test} from 'bun:test'

import {createRoot, useThree} from '@react-three/fiber'
import {act, StrictMode} from 'react'
import {PointerLockControls} from 'three/addons/controls/PointerLockControls.js'
import {WebGPURenderer} from 'three/webgpu'

import usePointerLock from '../src/usePointerLock.ts'

test('a click on the canvas locks the pointer, whose movement then turns the camera, until the options are false', async () => {
  // Real Fiber and Three controls with an inert renderer. No browser or GPU interaction.
  const previousActEnvironment = Object.getOwnPropertyDescriptor(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true})
  const ownerDocument: EventTarget & {pointerLockElement?: unknown} = new EventTarget
  const requestPointerLock = mock(() => {})
  const canvas = Object.assign(new EventTarget, {
    width: 100,
    height: 100,
    style: {},
    ownerDocument,
    requestPointerLock,
  }) as unknown as HTMLCanvasElement
  const renderer = new WebGPURenderer({canvas})
  renderer.hasInitialized = () => true
  // Fiber’s XR wiring clears the animation loop, which would otherwise initialize a real backend.
  renderer.setAnimationLoop = () => Promise.resolve()
  renderer.render = () => {}
  const root = createRoot(canvas)
  let scene: RootState | undefined
  function Look({options}: {options: EgoPointerLockOptions | false}) {
    const state = useThree()
    scene = state
    usePointerLock(options)
    return null
  }
  const render = (options: EgoPointerLockOptions | false) => act(async () => {
    root.render(<StrictMode><Look options={options} /></StrictMode>)
  })
  const lock = (element: unknown) => {
    ownerDocument.pointerLockElement = element
    ownerDocument.dispatchEvent(new Event('pointerlockchange'))
  }
  const turn = (movementX: number) => ownerDocument.dispatchEvent(Object.assign(new Event('mousemove'), {
    movementX,
    movementY: 0,
  }))
  try {
    await root.configure({
      renderer: () => renderer,
      frameloop: 'never',
      size: {
        width: 100,
        height: 100,
        top: 0,
        left: 0,
      },
    })
    const onLock = mock(() => {})
    const onUnlock = mock(() => {})
    await render({
      onLock,
      onUnlock,
    })
    expect(scene!.controls).toBeInstanceOf(PointerLockControls)
    canvas.dispatchEvent(new Event('click'))
    expect(requestPointerLock).toHaveBeenCalledTimes(1)
    turn(100)
    expect(scene!.camera.rotation.y).toBeCloseTo(0)
    lock(canvas)
    expect(onLock).toHaveBeenCalledTimes(1)
    turn(100)
    const turned = scene!.camera.rotation.y
    expect(turned).toBeLessThan(0)
    lock(null)
    expect(onUnlock).toHaveBeenCalledTimes(1)
    turn(100)
    expect(scene!.camera.rotation.y).toBe(turned)
    // An application that locks the pointer itself still turns the camera.
    await render({lockOnClick: false})
    canvas.dispatchEvent(new Event('click'))
    expect(requestPointerLock).toHaveBeenCalledTimes(1)
    lock(canvas)
    expect(onLock).toHaveBeenCalledTimes(1)
    turn(100)
    const further = scene!.camera.rotation.y
    expect(further).toBeLessThan(turned)
    await render(false)
    expect(scene!.controls).toBeNull()
    turn(100)
    expect(scene!.camera.rotation.y).toBe(further)
  } finally {
    await act(async () => root.unmount())
    await renderer.dispose()
    if (previousActEnvironment) {
      Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousActEnvironment)
    } else {
      Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    }
  }
})
