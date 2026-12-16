import type {Portrait as PortraitData, Quat, Vec3} from '#src/lib/gallery.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {Group} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import {CuboidCollider, RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import {useEffect, useLayoutEffect, useRef} from 'react'
import {Quaternion, Vector3} from 'three/webgpu'

import DynamicImageMaterial from '#component/DynamicImageMaterial'
import Interpretation, {useGaze} from '#component/Interpretation'
import PortraitLabel from '#component/PortraitLabel'
import {frameBack} from '#src/frames/base/PortraitFrame.ts'
import {portraitFrame} from '#src/frames/index.ts'
import {impactSounds} from '#src/lib/audio/impactSounds.ts'
import {requestFusion, useGallery} from '#src/lib/gallery.ts'
import {impactOf} from '#src/lib/gallery/fusion/impact/strike.ts'
import {forgetResult, resultGrowth} from '#src/lib/gallery/fusion/resultGrowth.ts'
import {hasPlacard} from '#src/lib/gallery/portraitFlavor.ts'
import portraitObjects from '#src/lib/gallery/portraitObjects.ts'
import {revealCaption, withCaption, withholdCaption} from '#src/lib/gallery/withheldCaption.ts'
import world from '#src/worlds/current.ts'

import FramedImage from './FramedImage.tsx'
import useHanging from './useHanging.ts'

export default function Portrait({portrait: p}: {portrait: PortraitData}) {
  const body = useRef<RapierRigidBody>(null)
  const group = useRef<Group>(null)
  const art = useRef<Group>(null)
  const placard = useRef<Group>(null)
  const held = useGallery(s => s.held === p.id)
  const w = p.width
  const h = p.height
  const frame = portraitFrame(p.frame)
  // The curator’s eye only floats in front of a work that stays on its wall, where nothing seizes it.
  const settled = p.hung && !p.fusing && !p.reserved && !held
  const interpreting = settled && Boolean(p.pending)
  const gaze = useGaze(interpreting, settled)
  // While the curator’s eye holds the name plate, the work withholds the title, creator and year the curator writes, so nothing tells them before the plate rolls to them, like the hint as the player aims at the work. Set before the curator’s first words, which take a request at least.
  useLayoutEffect(() => {
    if (gaze.shown && p.pending) {
      withholdCaption(p.id)
    }
  }, [gaze.shown, p.id, p.pending])
  /** the work as its name plate is to show it */
  const lettering = withCaption(p)
  const labeled = p.hung && !p.fusing && (hasPlacard(lettering) || gaze.shown)
  // Without a name plate to roll to them, it takes them on at once, and so it does as it leaves the world.
  useEffect(() => {
    if (!labeled) {
      revealCaption(p.id)
    }
  }, [labeled, p.id, p.withheld])
  useEffect(() => () => revealCaption(p.id), [p.id])
  useHanging(p, frame, held, art, placard)
  useEffect(() => {
    if (body.current && group.current) {
      portraitObjects.set(p.id, {
        body: body.current,
        group: group.current,
      })
    }
    return () => {
      portraitObjects.delete(p.id)
    }
  }, [p.id])
  // Hung, held or flown around by a fusion, the body is fixed or disabled, so only a loose work strikes anything.
  useEffect(() => {
    if (body.current) {
      return impactSounds.register(body.current, {
        kind: 'frame',
        sound: frame.impactSound,
      })
    }
  }, [frame])
  // A fusion flies the work around by its group meanwhile, so its body neither stands in the way nor falls.
  useEffect(() => {
    body.current?.setEnabled(!held && !p.reserved && !p.fusing)
  }, [held, p.reserved, p.fusing])
  // A fusion’s result grows to its size since it flipped out of its portal, until a fusion takes it over, by its group, or it leaves the world.
  useEffect(() => () => forgetResult(p.id), [p.id, p.fusing, p.reserved])
  useEffect(() => {
    if (!body.current) {
      return
    }
    body.current.setTranslation({
      x: p.position[0],
      y: p.position[1],
      z: p.position[2],
    }, false)
    const yawRotation = new Quaternion
    const q = p.orientation ? new Quaternion(...p.orientation) : yawRotation.setFromAxisAngle(new Vector3(0, 1, 0), p.rotation)
    body.current.setRotation(q, false)
  }, [p.position, p.rotation, p.orientation])
  useEffect(() => {
    if (!p.hung && p.velocity && body.current) {
      body.current.setLinvel({
        x: p.velocity[0],
        y: p.velocity[1],
        z: p.velocity[2],
      }, true)
      const [x, y, z] = p.spin ?? [2.2, 0.7, 2.8]
      body.current.setAngvel({
        x,
        y,
        z,
      }, true)
    }
  }, [p.hung, p.velocity, p.spin])
  useFrame(() => {
    const grown = p.fusing || p.reserved ? undefined : resultGrowth(p.id)
    if (grown !== undefined) {
      group.current?.scale.setScalar(grown)
    }
    const position = body.current?.translation()
    if (body.current && position && !p.hung && position.y < world.placement.floorHeight([position.x, position.y, position.z]) - 4) {
      const [x, y, z] = world.placement.recoveryPosition
      body.current.setTranslation({
        x,
        y,
        z,
      }, true)
      body.current.setLinvel({
        x: 0,
        y: 0,
        z: 0,
      }, true)
    }
  })
  return <RigidBody
    angularDamping={0.7} ccd colliders={false} friction={0.75} linearDamping={0.22} position={p.position} restitution={0.32} rotation={[0, p.rotation, 0]} type={p.hung ? 'fixed' : 'dynamic'} userData={{portraitId: p.id}} ref={body}
    onCollisionEnter={event => {
      if (p.hung || p.reserved || held) {
        return
      }
      const other: unknown = event.other.rigidBodyObject?.userData.portraitId
      const target = useGallery.getState().portraits.find(a => a.id === other)
      if (target?.hung && body.current) {
        requestFusion(target.id, p.id, impactOf(body.current))
      }
    }}
    onSleep={() => {
      if (!body.current || p.hung || held || p.reserved) {
        return
      }
      const pos = body.current.translation()
      const q = body.current.rotation()
      useGallery.getState().update(p.id, {
        position: [pos.x, pos.y, pos.z] as Vec3,
        orientation: [q.x, q.y, q.z, q.w] as Quat,
        velocity: undefined,
        spin: undefined,
      })
    }}
  >
    <CuboidCollider args={[w / 2 + frame.reach, h / 2 + frame.reach, frame.depth / 2]} mass={frame.mass(w, h)} position={[0, 0, frameBack + frame.depth / 2]} />
    <group
      userData={{
        pickup: true,
        portraitId: p.id,
      }} ref={group}
    >
      {/* The frame and its image, which move on their own while the work arrives on its wall. */}
      <group ref={art}>
        {/* Only a held work fades; hung ones stay opaque so the floor glass, which refracts opaque surfaces only, shows them in the room below. */}
        <FramedImage frame={frame} height={h} held={held} width={w} work={p.id}><DynamicImageMaterial
          canvasMaterial={p.canvasMaterial} canvasParameters={p.canvasParameters} maps={p.maps} opacity={held ? 0.3 : 1} size={{
            width: w,
            height: h,
          }} source={p.source} toneMapped={false} transparent={held}
        /></FramedImage>
      </group>
      {/* The placard hides while the work orbits a fusion’s portal, and a work hangs without one until it has anything to show on it. It stays as it was while the curator’s eye skims the work, and rolls to the caption once the eye is done, as the eye watches, which the work takes on as it has. */}
      <group ref={placard}>
        <Branch if={labeled}><PortraitLabel above={p.labelAbove} creator={lettering.creator} gap={world.placement.placardGap(p.wallId)} height={h} hold={gaze.holding} pending={p.pending} reach={frame.reach} title={lettering.title} width={w} year={lettering.year} onShown={() => revealCaption(p.id)} /></Branch>
      </group>
      {/* The curator’s gaze skims the work while its caption is being written, and a while at least. */}
      <Branch if={gaze.shown}><Interpretation id={p.id} active={interpreting} body={body} crop={p.crop} frame={frame} height={h} placard={placard} position={p.position} rotation={p.rotation} settledSince={gaze.settledSince} source={p.source} width={w} onDone={gaze.done} onGone={gaze.gone} /></Branch>
    </group>
  </RigidBody>
}
