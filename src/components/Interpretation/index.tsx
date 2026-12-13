import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Group, Texture} from 'three/webgpu'
import type {WireframeOptions} from 'wireframe-mask'

import {useFrame, useThree} from '@react-three/fiber'
import Branch from 'branch-component'
import makeSeed from 'make-seed'
import {useEffect, useRef, useState} from 'react'
import {Vector3} from 'three/webgpu'

import artworkHues from '#src/lib/artworkHues.ts'
import {artworkWireframe} from '#src/lib/artworkWireframes.ts'
import feel from '#src/lib/gallery/interpretation/feel.ts'
import Gaze from '#src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
import {holdArtworkTexture} from '#src/lib/useArtworkTexture.ts'
import world from '#src/worlds/current.ts'

type GazedWork = {
  frame: PortraitFrame
  height: number
  /** the work’s id, which rolls how the eye skims it, the same way every time */
  id: string
  /** where the work hangs, its middle */
  position: Vec3
  /** which way it faces, around y, toward +z at 0 */
  rotation: number
  source: Blob | string
  width: number
}

/** what a gaze knows of the work’s wireframe */
type Sight = {
  /** the work’s image, once loaded, which the wireframe is drawn of */
  artwork?: Texture<HTMLCanvasElement>
  /** stops waiting for the wireframe once the gaze is over */
  readonly controller: AbortController
  /** whether a wireframe is drawing */
  drawing: boolean
  /** the options of the wireframe drawn last, shown unless it failed */
  drawn?: WireframeOptions
}

/** whoever watches, in the space of the work, which the eye glances at */
const viewer = new Vector3

/**
 * The curator’s gaze on a work in its frame, in the space of the work, while the curator writes the work’s caption, see `Gaze`: from when it begins until the eye has shrunk away after it, unless the gaze can’t `linger` that long, like on a work leaving its wall, which it leaves at once.
 */
export default function Interpretation({active, linger, ...work}: GazedWork & {
  /** whether the curator writes the work’s caption right now */
  active: boolean
  /** whether the gaze may vanish at its own pace once the caption is written, rather than at once */
  linger: boolean
}) {
  const [shown, setShown] = useState(active)
  if (active && !shown) {
    setShown(true)
  }
  if (shown && !active && !linger) {
    setShown(false)
  }
  return <Branch if={shown}><Gazing active={active} onGone={() => setShown(false)} {...work} /></Branch>
}

/** How much room there is to either side of the work hanging at `position`, facing the way `rotation` turns it, out where the eye floats in front of the frame reaching `front` in front of the work’s middle: how far a wall or anything the player can’t aim through stands to the left and to the right. */
function roomBeside(position: Vec3, rotation: number, front: number, size: number, height: number) {
  const normal: Vec3 = [Math.sin(rotation), 0, Math.cos(rotation)]
  const tangent: Vec3 = [normal[2], 0, -normal[0]]
  const out = front + feel.out * size
  const probe: Vec3 = [position[0] + normal[0] * out, position[1] + feel.lift * height / 2, position[2] + normal[2] * out]
  return [world.wallDistance(probe, [-tangent[0], 0, -tangent[2]]), world.wallDistance(probe, tangent)] as const
}
/** Has the gaze show the work’s wireframe drawn with `feel.wireframe`, unless it is drawing one already or drew the last one with those options: as the review moves the wireframe’s knobs, it draws one at a time, each with the options as they are by then. */
function drawWireframe(sight: Sight, gaze: Gaze) {
  const options = feel.wireframe
  if (!sight.artwork || sight.drawing || sight.drawn === options) {
    return
  }
  const {signal} = sight.controller
  sight.drawing = true
  artworkWireframe(sight.artwork, {
    options,
    signal,
  }).then(mask => {
    if (!signal.aborted) {
      gaze.see(mask)
    }
  }).finally(() => {
    sight.drawing = false
    sight.drawn = options
  }).catch((error: unknown) => {
    if (!signal.aborted) {
      console.warn('The work’s wireframe could not be drawn; the curator’s gaze shows none.', error)
    }
  })
}
function Gazing({active, frame, height, id, onGone, position, rotation, source, width}: GazedWork & {
  active: boolean
  onGone: () => void
}) {
  const holder = useRef<Group>(null)
  const gaze = useRef<Gaze>(null)
  const sight = useRef<Sight>(null)
  const gone = useRef(false)
  const camera = useThree(state => state.camera)
  useEffect(() => {
    const group = holder.current
    if (!group) {
      return
    }
    // Visuals another gaze left behind have built their node graphs and compiled their pipelines already.
    const visuals = GazeVisuals.take()
    const current = new Gaze(visuals, {
      width,
      height,
      imageDepth: frame.imageDepth,
      front: frame.front,
      room: roomBeside(position, rotation, frame.front, Math.sqrt(width * height), height),
    }, makeSeed(id))
    const seen: Sight = {
      controller: new AbortController,
      drawing: false,
    }
    gaze.current = current
    sight.current = seen
    group.add(visuals.root)
    const artwork = holdArtworkTexture(source)
    // Its wireframe draws from the next frame on, see drawWireframe.
    artwork.texture.then(texture => {
      if (seen.controller.signal.aborted) {
        return
      }
      seen.artwork = texture
      return artworkHues(texture).then(hues => {
        if (!seen.controller.signal.aborted) {
          current.tint(hues)
        }
      })
    }).catch(() => {
      // The work shows its own placeholder; the gaze has no wireframe to show and keeps its light’s own hue.
    })
    return () => {
      seen.controller.abort()
      artwork.release()
      group.remove(visuals.root)
      visuals.release()
      if (gaze.current === current) {
        gaze.current = null
      }
      if (sight.current === seen) {
        sight.current = null
      }
    }
  }, [frame, height, id, position, rotation, source, width])
  useFrame((_, delta) => {
    const current = gaze.current
    const group = holder.current
    if (!current || !group || !sight.current) {
      return
    }
    drawWireframe(sight.current, current)
    group.updateWorldMatrix(true, false)
    group.worldToLocal(camera.getWorldPosition(viewer))
    current.update(delta, viewer, active)
    if (current.gone && !gone.current) {
      gone.current = true
      onGone()
    }
  })
  return <group ref={holder} />
}
