import type {KnotLightSlot} from 'knot-materials/KnotLights.ts'
import type {Color} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import KnotLightPanels, {knotLightDiffuserSize, knotLightDiffuserY, knotLightHousingSize, knotLightHousingY} from 'knot-materials/KnotLightPanels.ts'
import {useMemo, useRef} from 'react'

type LedPanelsProps = {
  /** the color the lit diffusers shine in before `surfaceIntensity`, `knotLightColor` by default; they only take on a new one while powered */
  color?: Color
  /** whether the diffusers draw first and the housings next, with the render orders −3 and −2, so the GPU skips what they hide */
  frontToBack?: boolean
  /** prefix for the group and the instanced meshes */
  name: string
  /** Receives every pane’s current brightness once per frame: the share of full power it gets, or 0 once something hit its diffuser. Scene lights follow it by intensity, which avoids recompiling lit materials. */
  onBrightness?: (brightness: Float32Array) => void
  /** whether the panes get power, true by default; switched off, every pane goes dark in a moment */
  powered?: boolean
  slots: ReadonlyArray<KnotLightSlot>
  /** the lit diffuser’s luminance relative to its light color, see `KnotLightPanels` */
  surfaceIntensity?: number
}

/** seconds the panes take to light up fully once powered, and to fade out as their drivers discharge once not */
const powerRamp = {
  on: 0.06,
  off: 0.2,
}

/** Ceiling LED panes, each going dark for good the moment anything hits its diffuser. */
export default function LedPanels({color, frontToBack = false, name, onBrightness, powered = true, slots, surfaceIntensity}: LedPanelsProps) {
  const panels = useDisposable(useMemo(() => new KnotLightPanels(slots, `${name}-led`, surfaceIntensity), [name, slots, surfaceIntensity]))
  /** the indices of the panes something hit */
  const dead = useRef(new Set<number>)
  const brightness = useRef(new Float32Array(slots.length))
  /** the share of full power the panes get right now, ramping toward `powered` */
  const power = useRef(powered ? 1 : 0)
  useFrame((_, delta) => {
    power.current = powered ? Math.min(1, power.current + delta / powerRamp.on) : Math.max(0, power.current - delta / powerRamp.off)
    if (powered && color) {
      panels.setColor(color)
    }
    const live = brightness.current
    for (let index = 0; index < slots.length; index++) {
      live[index] = dead.current.has(index) ? 0 : power.current
      panels.setIntensity(index, live[index])
    }
    onBrightness?.(live)
  })
  const hit = (index: number) => {
    dead.current.add(index)
    panels.setIntensity(index, 0)
  }
  return <group name={`${name}-lights`}>
    <primitive object={panels.housings} renderOrder={frontToBack ? -2 : 0} />
    <primitive object={panels.diffusers} renderOrder={frontToBack ? -3 : 0} />
    <RigidBody colliders={false} type='fixed'>
      {slots.map((slot, index) => <group key={slot.id} position={slot.position}>
        <CuboidCollider args={[knotLightHousingSize[0] / 2, knotLightHousingSize[1] / 2, knotLightHousingSize[2] / 2]} friction={0.6} position={[0, knotLightHousingY, 0]} restitution={0.08} />
        <CuboidCollider args={[knotLightDiffuserSize[0] / 2, knotLightDiffuserSize[1] / 2, knotLightDiffuserSize[2] / 2]} position={[0, knotLightDiffuserY, 0]} restitution={0.08} onCollisionEnter={() => hit(index)} />
      </group>)}
    </RigidBody>
  </group>
}
