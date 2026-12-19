import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Portrait, Vec3} from '#src/lib/gallery/types.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {RefObject} from 'react'
import type {Group, Texture} from 'three/webgpu'
import type {WireframeOptions} from 'wireframe-mask'

import {useFrame, useThree} from '@react-three/fiber'
import {useRapier} from '@react-three/rapier'
import makeSeed from 'make-seed'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {Box3, Matrix4, Mesh, Vector3} from 'three/webgpu'

import artworkHues from '#src/lib/artworkHues.ts'
import GazeSound from '#src/lib/audio/GazeSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import {useGallery} from '#src/lib/gallery.ts'
import eyeRoom, {eyeSight} from '#src/lib/gallery/interpretation/eyeRoom.ts'
import feel from '#src/lib/gallery/interpretation/feel.ts'
import Gaze from '#src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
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
  artwork?: Texture<HTMLCanvasElement>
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
/** the box the work’s name plate takes up as it hangs or rolls, in the space of the work, whose middle the eye watches once it is done and flies to, to stare at it from up close */
const plate = new Box3
/** from the space of the name plate’s card to that of the work */
const cardToWork = new Matrix4
/** where the eye floats, in the world, which the gaze is heard from */
const eyeAt = new Vector3

/**
 * Whether the curator’s gaze shows on a work, see {@link Interpretation}: from when the curator begins to write the work’s caption, `active`, until its eye has dived back into the work after it, which the gaze tells by calling `gone`, unless the work isn’t `settled` that long, like one leaving its wall, which it leaves at once. The work’s name plate holds off its roll to the caption while `holding`, until the gaze tells it is `done`, and the eye watches it roll before it vanishes.
 * It tells since when the work has been settled, `settledSince` on the page’s clock, which the eye waits on until the work has hung for `feel.delay` seconds.
 */
export function useGaze(active: boolean, settled: boolean) {
  const [shown, setShown] = useState(active)
  const [finished, setFinished] = useState(false)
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
  // Written anew, the caption waits for the eye again.
  if (active && finished) {
    setFinished(false)
  }
  return {
    shown,
    settledSince,
    holding: shown && !finished,
    done: () => setFinished(true),
    gone: () => {
      setShown(false)
      setFinished(false)
    },
  }
}

/**
 * The curator’s gaze on a work in its frame, in the space of the work, see `Gaze`, mounted while {@link useGaze} shows it: once the work has hung for `feel.delay` seconds, counted from `settledSince`, and its X-ray is there, see `Gaze.expectXray`, it skims the work from its middle, and its region of interest, `crop`, next, if it has one by then, while the curator writes the work’s caption, `active`, and at least `feel.minimum` seconds, however soon the caption is written, then calls `onDone`, watches the work’s name plate in `placard` roll to the caption, flies to it and stares at it from up close, and calls `onGone` once its eye has dived back into the work after that.
 * It sounds from its eye (see `GazeSound`) from as soon as the sound can play, once the player’s first click made the sound engine and while the sound is on.
 */
export default function Interpretation({active, body, crop, frame, height, id, onDone, onGone, placard, position, rotation, settledSince, source, width}: GazedWork & {
  /** whether the curator writes the work’s caption right now */
  active: boolean
  onDone: () => void
  onGone: () => void
  /** what holds the work’s name plate, if it has one, which the eye watches roll to the caption once it is done */
  placard: RefObject<Group | null>
  /** since when the work hangs where it does, on the page’s clock, see `useGaze` */
  settledSince: RefObject<number>
}) {
  const holder = useRef<Group>(null)
  const gaze = useRef<Gaze>(null)
  const sight = useRef<Sight>(null)
  const sound = useRef<GazeSound>(null)
  /** whether it told it was done last, which it tells anew once it is done again after it was turned active meanwhile */
  const done = useRef(false)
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
    }, makeSeed(id), (performance.now() - settledSince.current) / 1000)
    const seen: Sight = {
      controller: new AbortController,
      drawing: false,
      source,
    }
    gaze.current = current
    sight.current = seen
    group.add(visuals.root)
    const artwork = holdArtworkTexture(source)
    // Its eye waits for the work’s X-ray before it pops in, which an AI may take a while to paint, so its spot shows the X-ray from the first.
    current.expectXray()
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
      // The work shows its own placeholder; the gaze has no X-ray to show, so its spot stays dark, and keeps its light’s own hue.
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
    // Done, the eye watches the name plate, also as it rolls, and flies to it; turned active again, it flies back from it.
    const card = cardOf(placard.current)
    current.update(delta, viewer, active, card && plateOf(card, group))
    if (current.done !== done.current) {
      done.current = current.done
      if (current.done) {
        onDone()
      }
    }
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
/** The card of the work’s name plate in what holds it, whose middle it rolls round, if it hangs one. */
function cardOf(placard: Group | null) {
  const card = placard?.getObjectByName('portrait-label')
  return card instanceof Mesh ? card as Mesh : undefined
}
/** The box the card of the work’s name plate takes up in the space of the work `group` holds, as it hangs or rolls. */
function plateOf(card: Mesh, group: Group) {
  const {geometry} = card
  if (!geometry.boundingBox) {
    geometry.computeBoundingBox()
  }
  card.updateWorldMatrix(true, false)
  cardToWork.copy(group.matrixWorld).invert().multiply(card.matrixWorld)
  return plate.copy(geometry.boundingBox!).applyMatrix4(cardToWork)
}
/** Where the gaze sounds: in the world, once the player’s first click made the sound engine, while the sound is on. */
function audio() {
  const engine = SoundEngine.existing()
  return engine && useGallery.getState().sound ? engine.world : undefined
}
