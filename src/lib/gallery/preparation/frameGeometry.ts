import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Portrait} from '../types.ts'
import type {BufferGeometry} from 'three/webgpu'

import {portraitFrame} from '#src/frames/index.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import Spares from './Spares.ts'

/** the work’s size in meters, excluding the moulding */
export type FrameSize = Pick<Portrait, 'height' | 'width'>
type Spare = FrameSize & {
  frame: PortraitFrame
  geometry: BufferGeometry
  /** While a portal is open, only its own result can take this one. */
  work?: string
}

const spares = new Spares<Spare>
const fits = (frame: PortraitFrame, {width, height}: FrameSize, work?: string) => (spare: Spare) => spare.frame === frame && spare.width === width && spare.height === height && spare.work === work
const build = (frame: PortraitFrame, {width, height}: FrameSize) => frame.createGeometry(width, height, graphicsProfile.frameTriangles)

/** an exact moulding kept for the result of a fusion: its geometry, which the portal draws ahead, and how to dispose it unless the result took it over */
export type FrameReservation = {
  geometry: BufferGeometry
  release: () => void
}

/** Keep one exact moulding for the next work of this size. Unlike the material samples, it belongs to that work alone. */
export function prepareFrameGeometry(frame: PortraitFrame, {width, height}: FrameSize) {
  const size = {
    width,
    height,
  }
  if (!spares.some(fits(frame, size))) {
    spares.put({
      frame,
      width,
      height,
      geometry: build(frame, size),
    })
  }
  return size
}

/** The result’s exact dimensions are known as soon as it comes in. Reserve its geometry until it takes over or the portal closes; nothing where the work keeps the one it has. */
export function reserveResultFrame(work: Pick<Portrait, 'frame' | 'height' | 'id' | 'width'>, frameId: Portrait['frame'], size: FrameSize): FrameReservation | undefined {
  const frame = portraitFrame(frameId)
  const {width, height} = size
  if (frame === portraitFrame(work.frame) && width === work.width && height === work.height) {
    // The existing FramedImage keeps its geometry.
    return
  }
  const geometry = spares.take(fits(frame, size))?.geometry ?? build(frame, size)
  const spare = {
    frame,
    width,
    height,
    work: work.id,
    geometry,
  }
  spares.put(spare)
  return {
    geometry,
    release: () => {
      spares.take(candidate => candidate === spare)?.geometry.dispose()
    },
  }
}

/** The world’s portrait owns and disposes what it takes. A detached viewer must never consume a spare. */
export function takeFrameGeometry(frame: PortraitFrame, width: number, height: number, work: string) {
  const size = {
    width,
    height,
  }
  return spares.take(fits(frame, size, work))?.geometry ?? spares.take(fits(frame, size))?.geometry ?? build(frame, size)
}
