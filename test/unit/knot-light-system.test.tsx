import type {Group, InstancedMesh} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {advance} from '@react-three/fiber'
import {BallCollider, RigidBody} from '@react-three/rapier'
import KnotLightPanels, {knotLightDiffuserSize, knotLightDiffuserY, knotLightHousingSize, knotLightHousingY} from 'knot-materials/KnotLightPanels.ts'
import {act, createRef} from 'react'

import LedPanels from '../../src/components/LedPanels/index.tsx'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const slots = [0, 1].map(slot => ({
  id: `0:${slot}`,
  position: [slot * 3, 5, 0] as [number, number, number],
  row: 0,
  slot,
}))
/** how fast a ball of the radius tossed up from 1 m below a face rises, so it reaches the face at 1 m/s, a far cry from a throw */
const toss = (radius: number) => Math.sqrt(1 + 2 * 9.81 * (1 - radius))
test('the exposed emitter hangs under its housing without overlapping it and glows untouched by tone mapping', () => {
  const panels = new KnotLightPanels(slots.slice(0, 1))
  try {
    expect(knotLightDiffuserY + knotLightDiffuserSize[1] / 2).toBeLessThan(knotLightHousingY - knotLightHousingSize[1] / 2)
    expect(panels.diffuserMaterial.toneMapped).toBe(false)
    expect(panels.diffuserMaterial.transparent).toBe(false)
  } finally {
    panels.dispose()
  }
})
test('each pane’s intensity changes only its own instance, and a new set of panes starts out lit', () => {
  const panels = new KnotLightPanels(slots)
  const fresh = new KnotLightPanels(slots)
  try {
    panels.setIntensity(0, 0.45)
    expect(panels.intensities.getX(0)).toBeCloseTo(0.45)
    expect(panels.intensities.getX(1)).toBe(1)
    panels.setIntensity(0, 0)
    expect(panels.intensities.getX(0)).toBe(0)
    expect([...fresh.intensities.array]).toEqual([1, 1])
  } finally {
    panels.dispose()
    fresh.dispose()
  }
})
test('anything touching a diffuser puts its pane out for good, however gently, while the housing’s rim and the other panes stay as they were', async () => {
  const lights = createRef<Group>()
  let brightness: Array<number> = []
  /** the balls that touched anything */
  const touched = new Set<string>
  const diffuserBottom = slots[0].position[1] + knotLightDiffuserY - knotLightDiffuserSize[1] / 2
  const housingBottom = slots[0].position[1] + knotLightHousingY - knotLightHousingSize[1] / 2
  await using mounted = await mountPhysics(<>
    <group ref={lights}>
      <LedPanels
        name='test' slots={slots} onBrightness={value => {
          brightness = [...value]
        }}
      />
    </group>
    {/* a ball floating up to the middle of the first pane’s diffuser */}
    <RigidBody colliders={false} linearVelocity={[0, toss(0.1), 0]} position={[0.3, diffuserBottom - 1, 0.2]} onCollisionEnter={() => touched.add('diffuser')}>
      <BallCollider args={[0.1]} />
    </RigidBody>
    {/* one up to the second pane’s housing, between the edges of the diffuser and the housing */}
    <RigidBody colliders={false} linearVelocity={[0, toss(0.04), 0]} position={[slots[1].position[0] + (knotLightDiffuserSize[0] + knotLightHousingSize[0]) / 4, housingBottom - 1, 0]} onCollisionEnter={() => touched.add('rim')}>
      <BallCollider args={[0.04]} />
    </RigidBody>
  </>, {gravity: [0, -9.81, 0]})
  const diffusers = lights.current!.getObjectByName('test-led-diffusers') as InstancedMesh
  const intensity = (index: number) => diffusers.geometry.getAttribute('lightIntensity').getX(index)
  let time = 0
  const frame = async () => {
    mounted.physics.step(1 / 60)
    time += 1000 / 60
    await act(async () => advance(time))
  }
  await frame()
  expect(brightness).toEqual([1, 1])
  for (let i = 0; i < 120; i++) {
    await frame()
  }
  expect(touched).toEqual(new Set(['diffuser', 'rim']))
  expect(intensity(0)).toBe(0)
  expect(intensity(1)).toBe(1)
  expect(brightness).toEqual([0, 1])
})
