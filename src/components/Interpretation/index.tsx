import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {RefObject} from 'react'
import type {Group, Texture} from 'three/webgpu'
import type {WireframeOptions} from 'wireframe-mask'

import {useFrame, useThree} from '@react-three/fiber'
import {useRapier} from '@react-three/rapier'
import makeSeed from 'make-seed'
import {useEffect, useRef, useState} from 'react'
import {Vector3} from 'three/webgpu'

import artworkHues from '#src/lib/artworkHues.ts'
import {artworkWireframe} from '#src/lib/artworkWireframes.ts'
import eyeRoom from '#src/lib/gallery/interpretation/eyeRoom.ts'
import feel from '#src/lib/gallery/interpretation/feel.ts'
import Gaze from '#src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
import {holdArtworkTexture} from '#src/lib/useArtworkTexture.ts'

type GazedWork = {
  /** the work’s body, whose frame the eye floats in front of, which leaves the eye room all the same */
  body: RefObject<RapierRigidBody | null>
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
 * Whether the curator’s gaze shows on a work, see {@link Interpretation}: from when the curator begins to write the work’s caption, `active`, until its eye has shrunk away after it, which the gaze tells by calling `gone`, unless it can’t `linger` that long, like on a work leaving its wall, which it leaves at once. The work’s name plate waits for it before it rolls to the caption.
 */
export function useGaze(active: boolean, linger: boolean) {
  const [shown, setShown] = useState(active)
  if (active && !shown) {
    setShown(true)
  }
  if (shown && !active && !linger) {
    setShown(false)
  }
  return {
    shown,
    gone: () => setShown(false),
  }
}

/**
 * The curator’s gaze on a work in its frame, in the space of the work, see `Gaze`, mounted while {@link useGaze} shows it: it skims the work while the curator writes the work’s caption, `active`, and at least `feel.minimum` seconds, however soon the caption is written, and calls `onGone` once its eye has shrunk away after that.
 */
export default function Interpretation({active, body, frame, height, id, onGone, position, rotation, source, width}: GazedWork & {
  /** whether the curator writes the work’s caption right now */
  active: boolean
  onGone: () => void
}) {
  const holder = useRef<Group>(null)
  const gaze = useRef<Gaze>(null)
  const sight = useRef<Sight>(null)
  const gone = useRef(false)
  const camera = useThree(state => state.camera)
  // Only these two of the physics, which stay the same while it pauses and resumes.
  const {rapier, world: physics} = useRapier()
  useEffect(() => {
    const group = holder.current
    if (!group) {
      return
    }
    // Visuals another gaze left behind have built their node graphs and compiled their pipelines already.
    const visuals = GazeVisuals.take()
    const work = {
      width,
      height,
      imageDepth: frame.imageDepth,
      front: frame.front,
    }
    // The eye finds its place as it pops in, where nothing stands in its way as things stand now.
    const current = new Gaze(visuals, {
      ...work,
      fits: eyeRoom({
        rapier,
        world: physics,
      }, position, rotation, work, body.current ?? undefined),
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
  }, [body, frame, height, id, physics, position, rapier, rotation, source, width])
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
