import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Portrait, Vec3} from '#src/lib/gallery/types.ts'
import type {ArtworkTexture} from '#src/lib/loadArtworkTexture.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {RefObject} from 'react'
import type {Group} from 'three/webgpu'
import type {WireframeOptions} from 'wireframe-mask'

import {useFrame, useThree} from '@react-three/fiber'
import {useRapier} from '@react-three/rapier'
import getSeed from 'get-seed'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {Vector3} from 'three/webgpu'

import artworkHues from '#src/lib/artworkHues.ts'
import GazeSound from '#src/lib/audio/GazeSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import {useGallery} from '#src/lib/gallery.ts'
import eyeRoom, {eyeSight} from '#src/lib/gallery/interpretation/eyeRoom.ts'
import feel from '#src/lib/gallery/interpretation/feel.ts'
import Gaze from '#src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
import inView from '#src/lib/rendering/inView.ts'
import {holdArtworkTexture} from '#src/lib/useArtworkTexture.ts'
import {xrayEngine} from '#src/lib/xray/index.ts'

type GazedWork = {
  /** the work’s body, whose frame the eye floats in front of, which leaves the eye room all the same */
  body: RefObject<RapierRigidBody | null>
  /** the work’s region of interest, once the curator’s AI framed it along with the caption, which the eye looks at right after the work’s middle if it has it by then */
  crop: Portrait['crop']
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

/** what a gaze knows of the work’s X-ray */
type Sight = {
  /** the work’s image, once loaded, which the X-ray is made of */
  artwork?: ArtworkTexture
  /** stops waiting for the X-ray once the gaze is over */
  readonly controller: AbortController
  /** whether an X-ray is in the making */
  drawing: boolean
  /** the wireframe options of the X-ray made last, shown unless it failed */
  drawn?: WireframeOptions
  /** where the work’s image comes from */
  readonly source: Blob | string
}

/** whoever watches, in the space of the work, which the eye glances at */
const viewer = new Vector3
/** where the eye floats, in the world, which the gaze is heard from */
const eyeAt = new Vector3

/**
 * Whether the curator’s gaze shows on a work, see {@link Interpretation}: from when the curator begins to write the work’s caption, `active`, until its eye has gone back into the work after it, which the gaze tells by calling `gone`, unless the work isn’t `settled` that long, like one leaving its wall, which it leaves at once. The work’s name plate holds off its roll to the caption as long as it is `shown`.
 * It tells since when the work has been settled, `settledSince` on the page’s clock, which the eye waits on until the work has hung for `feel.delay` seconds, and `count`s the gazes gone so far, which keys the one that shows: where the caption is being written anew by the time one is gone, the next takes its place.
 */
export function useGaze(active: boolean, settled: boolean) {
  const [shown, setShown] = useState(active)
  const [count, setCount] = useState(0)
  const settledSince = useRef(0)
  // Set as the work settles, before the gaze mounted by the same render reads it in an effect of its own, as every layout effect runs before those.
  useLayoutEffect(() => {
    if (settled) {
      settledSince.current = performance.now()
    }
  }, [settled])
  if (active && !shown) {
    setShown(true)
  }
  if (shown && !active && !settled) {
    setShown(false)
  }
  return {
    count,
    shown,
    settledSince,
    gone: () => {
      setShown(false)
      setCount(gazes => gazes + 1)
    },
  }
}

/**
 * The curator’s gaze on a work in its frame, in the space of the work, see `Gaze`, mounted while {@link useGaze} shows it: once the work has hung for `feel.delay` seconds, counted from `settledSince`, its eye pops in and looks about the work from its middle, and its region of interest, `crop`, next, if it has one by then, skimming it with its beam as soon as the work’s X-ray is there, while the curator writes the work’s caption, `active`, and at least `feel.minimum` seconds, however soon the caption is written, then goes back into the work, and it calls `onGone` shortly after, for the work’s name plate to roll to the caption.
 * It sounds from its eye (see `GazeSound`) from as soon as the sound can play, once the player’s first click made the sound engine and while the sound is on.
 */
export default function Interpretation({active, body, crop, frame, height, id, onGone, position, rotation, settledSince, source, width}: GazedWork & {
  /** whether the curator writes the work’s caption right now */
  active: boolean
  onGone: () => void
  /** since when the work hangs where it does, on the page’s clock, see `useGaze` */
  settledSince: RefObject<number>
}) {
  const holder = useRef<Group>(null)
  const gaze = useRef<Gaze>(null)
  const sight = useRef<Sight>(null)
  const sound = useRef<GazeSound>(null)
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
    // The eye finds its place as it pops in, where nothing stands in its way as things stand by then, and sees whoever watches where nothing stands between them.
    const own = body.current ?? undefined
    const current = new Gaze(visuals, {
      ...work,
      fits: eyeRoom({
        rapier,
        world: physics,
      }, position, rotation, work, own),
      sees: eyeSight({
        rapier,
        world: physics,
      }, position, rotation, own),
    }, getSeed(id), (performance.now() - settledSince.current) / 1000)
    const seen: Sight = {
      controller: new AbortController,
      drawing: false,
      source,
    }
    gaze.current = current
    sight.current = seen
    group.add(visuals.root)
    const artwork = holdArtworkTexture(source)
    // Its X-ray is made from the next frame on, see makeXray.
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
      // The work shows its own placeholder; the gaze has no X-ray to show, so its beam stays out, and keeps its light’s own hue.
      current.missXray()
    })
    return () => {
      seen.controller.abort()
      artwork.release()
      group.remove(visuals.root)
      visuals.release()
      // Its sound goes with it, while whatever it played last rings out.
      sound.current?.stop()
      sound.current = null
      if (gaze.current === current) {
        gaze.current = null
      }
      if (sight.current === seen) {
        sight.current = null
      }
    }
  }, [body, frame, height, id, physics, position, rapier, rotation, settledSince, source, width])
  useFrame((_, delta) => {
    const current = gaze.current
    const group = holder.current
    if (!current || !group || !sight.current) {
      return
    }
    makeXray(sight.current, current)
    current.heed(crop)
    group.updateWorldMatrix(true, false)
    group.worldToLocal(camera.getWorldPosition(viewer))
    // The player looks the eye’s way while its middle is in their view, where it was drawn last.
    current.update(delta, viewer, active, inView(camera, current.visuals.eye.getWorldPosition(eyeAt)))
    current.visuals.eye.getWorldPosition(eyeAt)
    const at: Vec3 = [eyeAt.x, eyeAt.y, eyeAt.z]
    if (!sound.current) {
      const output = audio()
      sound.current = output ? new GazeSound(output, at) : null
    }
    sound.current?.follow(at, current)
    if (current.gone && !gone.current) {
      gone.current = true
      onGone()
    }
  })
  return <group ref={holder} />
}

/** Has the gaze show the work’s X-ray, see `xrayEngine`, a wireframe drawn with `feel.wireframe` or a radiograph an AI painted, unless one is in the making already or the last one was made with those options: as the review moves the wireframe’s knobs, it draws one at a time, each with the options as they are by then, while a painted one stays the same. */
function makeXray(sight: Sight, gaze: Gaze) {
  const options = feel.wireframe
  if (!sight.artwork || sight.drawing || sight.drawn === options) {
    return
  }
  const {signal} = sight.controller
  sight.drawing = true
  xrayEngine.xray({
    artwork: sight.artwork,
    source: sight.source,
  }, {
    wireframe: options,
    signal,
  }).then(mask => {
    if (!signal.aborted) {
      gaze.see(mask, xrayEngine.look)
    }
  }).finally(() => {
    sight.drawing = false
    sight.drawn = options
  }).catch((error: unknown) => {
    if (signal.aborted) {
      return
    }
    gaze.missXray()
    console.warn('The work’s X-ray could not be made; the curator’s gaze shows none.', error)
  })
}
/** Where the gaze sounds: in the world, once the player’s first click made the sound engine, while the sound is on. */
function audio() {
  const engine = SoundEngine.existing()
  return engine && useGallery.getState().sound ? engine.world : undefined
}
