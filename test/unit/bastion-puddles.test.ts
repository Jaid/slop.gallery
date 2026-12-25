import type {Vec3} from '../../src/lib/gallery/types.ts'

import {expect, test} from 'bun:test'

import {vec2} from 'math'
import {Mesh, MeshBasicNodeMaterial, Raycaster, Vector3} from 'three/webgpu'

import {apseOpeningPoint, apseOpenings, bastionApproach, bastionClearance, bastionCurve, bastionDoorwayRises, bastionLinkStart, bastionLinkWidth, bastionMouth, bastionPool} from '../../src/lib/gallery/bastion.ts'
import {bastionLink} from '../../src/lib/gallery/bastionNetwork.ts'
import {climbApproach, climbApproachPools, climbApproachRises, climbDrain, climbHairpin, climbMouth, climbRun} from '../../src/lib/gallery/climb.ts'
import {forgeVestibule} from '../../src/lib/gallery/forge.ts'
import RouteVaultGeometry from '../../src/lib/gallery/passages/RouteVaultGeometry.ts'
import CastleStoneMaterial from '../../src/lib/materials/CastleStoneMaterial.ts'
import PuddledCastleStoneMaterial from '../../src/lib/materials/PuddledCastleStoneMaterial.ts'
import {reflectionGroup} from '../../src/worlds/gallery/activations.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

/** where a body standing on the floor at the height reaches above it: its feet, its middle, its eyes and its head in a jump */
const body = (x: number, y: number, z: number) => [0.05, 0.9, 1.75, 2.7].map((height): Vec3 => [x, y + height, z])
const floorY = slopGallery.room('bastion').floorY
test('the pool lies on the landing in front of the link’s doorway, on its axis, where the curve’s paving runs level and unbroken', () => {
  const [poolX, poolZ] = bastionPool.center
  const [doorwayX, doorwayZ] = bastionLinkStart.point
  expect(poolX).toBe(doorwayX)
  expect(poolZ).toBeLessThan(doorwayZ)
  expect(bastionPool.depth).toBeGreaterThan(0)
  expect(bastionCurve.pits).toEqual([])
  const paving = new RouteVaultGeometry(bastionCurve)
  const material = new MeshBasicNodeMaterial
  try {
    const mesh = new Mesh(paving.paving, material)
    const ray = new Raycaster
    // Straight down onto the floor all over the pool, within the curve’s walls, the paving lies at the Bastion’s floor.
    let floor = 0
    for (let dx = -bastionPool.radius; dx <= bastionPool.radius; dx += 0.2) {
      for (let dz = -bastionPool.radius; dz <= bastionPool.radius; dz += 0.2) {
        const [x, z] = [poolX + dx, poolZ + dz]
        if (Math.hypot(dx, dz) > bastionPool.radius || !bastionCurve.stationAt(x, z) || bastionCurve.route.at(bastionCurve.stationAt(x, z)!.along).y > floorY) {
          continue
        }
        ray.set(new Vector3(x, floorY + 1, z), new Vector3(0, -1, 0))
        expect(ray.intersectObject(mesh)[0]?.point.y).toBeCloseTo(floorY, 6)
        floor++
      }
    }
    expect(floor).toBeGreaterThan(150)
  } finally {
    paving.dispose()
    material.dispose()
  }
})
test('the curve’s paving rises along its doorways onto floors at its own level, so the water keeps clear of them: along the gate in the apse’s crown, jamb to jamb, and along the link’s doorway on the landing', () => {
  const [gateRise, linkRise] = bastionDoorwayRises
  const middle = ({from, to}: typeof gateRise) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const
  const length = ({from, to}: typeof gateRise) => vec2.distance(from, to)
  // on the curve’s left wall, where the gate comes through it, a chord of the wall’s arc as wide as the gate there
  const gate = apseOpenings.find(({name}) => name === 'gate')!
  const [gateX, gateZ] = apseOpeningPoint({
    arc: gate.arc,
    angle: gate.back.angle,
  }, bastionClearance)
  expect(middle(gateRise)[0]).toBeCloseTo(gateX, 6)
  expect(Math.abs(middle(gateRise)[1] - gateZ)).toBeLessThan(0.1)
  expect(length(gateRise)).toBeGreaterThan(gate.back.width)
  expect(length(gateRise)).toBeLessThan(gate.back.width * 1.05)
  // along the landing’s wall, the link’s doorway from wall to wall
  const [doorwayX, doorwayZ] = bastionLinkStart.point
  expect(middle(linkRise)[0]).toBeCloseTo(doorwayX, 9)
  expect(linkRise.from[1]).toBe(doorwayZ)
  expect(linkRise.to[1]).toBe(doorwayZ)
  expect(length(linkRise)).toBeCloseTo(bastionLinkWidth, 9)
  for (const rise of bastionDoorwayRises) {
    expect(rise.height).toBeGreaterThan(bastionPool.depth)
  }
})
test('the gallery’s bastion-seeing_puddles fences the mouth, the curve, the approach and the link’s run back onto the landing, and gives the puddles the shared mirror there', () => {
  const fence = slopGallery.geofences.get('bastion-seeing_puddles')!
  const bastion = slopGallery.room('bastion').fence
  // all the way from the doorway in the Oculus’ east wall, down the mouth and round the curve, up its climb and down the approach to the Lodge’s east doorway
  for (const [x, z] of bastionMouth.path) {
    for (const position of body(x, bastionMouth.floorY, z)) {
      expect(fence.contains(position)).toBe(true)
    }
  }
  let inside = 0
  for (let along = 0.05; along < bastionCurve.route.length; along += 0.1) {
    const {point: [x, z], y} = bastionCurve.route.at(along)
    for (const position of body(x, y, z)) {
      const fences = slopGallery.geofences.getMatches(position)
      expect(fences).toContain('bastion-seeing_puddles')
      expect(reflectionGroup(fences)).toBe('bastion')
      inside++
    }
  }
  expect(inside).toBeGreaterThan(1700)
  const [[fromX, approachZ], [toX]] = bastionApproach.path
  for (let x = fromX - 0.05; x > toX; x -= 0.3) {
    expect(reflectionGroup(slopGallery.geofences.getMatches([x, bastionApproach.floorY + 0.9, approachZ]))).toBe('bastion')
  }
  // a few meters into the link, but not along its strip south of the Lodge
  const link = bastionLink.route
  const {point: [linkX, linkZ], y: linkY} = link.at(2)
  expect(fence.contains([linkX, linkY + 0.9, linkZ])).toBe(true)
  const {point: [stripX, stripZ], y: stripY} = link.at(link.pieces[2].from + 2)
  expect(fence.contains([stripX, stripY + 0.9, stripZ])).toBe(false)
  // Its boxes are the Bastion’s own, so the Bastion’s fence holds all of it.
  for (const box of fence.boxes) {
    expect(bastion.boxes).toContainEqual(box)
  }
})
test('the approach to the Forge lies level with the ground floor’s mirror, its pools on its paving round the drain and out toward the vestibule, which rises along the vestibule’s arch and the run’s end', () => {
  const level = climbApproach.route.end.y
  // The ground floor’s mirror lies at 0 (see GalleryReflection), the Forge’s floor too.
  expect(level).toBe(0)
  expect(climbApproach.route.at(0).y).toBe(level)
  expect(slopGallery.room('forge').floorY).toBe(level)
  const [drainPool, turnPool] = climbApproachPools
  const [drainX, drainZ] = climbDrain.center
  expect(Math.hypot(drainPool.center[0] - drainX, drainPool.center[1] - drainZ)).toBeLessThan(drainPool.radius / 2)
  // where the strip on to the vestibule begins, on its axis
  expect(turnPool.center[1]).toBe(forgeVestibule.center[1])
  const paving = new RouteVaultGeometry(climbApproach)
  const material = new MeshBasicNodeMaterial
  try {
    const mesh = new Mesh(paving.paving, material)
    const ray = new Raycaster
    // Straight down onto the floor all over both pools, the paving lies level, but for the drain’s hole.
    for (const {center: [poolX, poolZ], depth, radius} of climbApproachPools) {
      expect(depth).toBeGreaterThan(0)
      let floor = 0
      for (let dx = -radius; dx <= radius; dx += 0.2) {
        for (let dz = -radius; dz <= radius; dz += 0.2) {
          ray.set(new Vector3(poolX + dx, level + 1, poolZ + dz), new Vector3(0, -1, 0))
          const hit = ray.intersectObject(mesh).at(0)
          if (Math.hypot(dx, dz) > radius || !hit) {
            continue
          }
          expect(hit.point.y).toBeCloseTo(level, 6)
          floor++
        }
      }
      expect(floor).toBeGreaterThan(100)
    }
  } finally {
    paving.dispose()
    material.dispose()
  }
  const [archRise, runRise] = climbApproachRises
  // along the vestibule’s west arch, where the approach ends, across its whole width
  const [archX, archZ] = climbApproach.route.end.point
  expect(archX).toBeCloseTo(forgeVestibule.center[0] - forgeVestibule.radius, 9)
  expect([archRise.from[0], archRise.to[0]]).toEqual([archX, archX])
  expect((archRise.from[1] + archRise.to[1]) / 2).toBeCloseTo(archZ, 9)
  expect(Math.abs(archRise.to[1] - archRise.from[1])).toBeCloseTo(climbApproach.width, 9)
  // across the run’s end, where the approach begins
  const [runX, runZ] = climbRun.route.end.point
  expect(climbApproach.route.at(0).point).toEqual([runX, runZ])
  expect([runRise.from[1], runRise.to[1]]).toEqual([runZ, runZ])
  expect((runRise.from[0] + runRise.to[0]) / 2).toBeCloseTo(runX, 9)
  expect(Math.abs(runRise.to[0] - runRise.from[0])).toBeCloseTo(climbRun.width, 9)
  for (const rise of climbApproachRises) {
    expect(rise.height).toBeGreaterThan(Math.max(...climbApproachPools.map(({depth}) => depth)))
  }
})
test('the gallery’s bastion-seeing_climb_puddles fences the approach to the Forge, the run and the hairpin’s top, which look onto its puddles, and gives them the ground floor’s mirror there', () => {
  const fence = slopGallery.geofences.get('bastion-seeing_climb_puddles')!
  for (const passage of [climbApproach, climbRun]) {
    for (let along = 0.05; along < passage.route.length; along += 0.25) {
      const {point: [x, z], y} = passage.route.at(along)
      for (const position of body(x, y, z)) {
        const fences = slopGallery.geofences.getMatches(position)
        expect(fences).toContain('bastion-seeing_climb_puddles')
        expect(reflectionGroup(fences)).toBe('ground')
      }
    }
  }
  // up the hairpin’s east leg, whose top looks straight up the run onto the approach, but not down its turn or its west leg, nor in the mouth under the run
  const hairpin = climbHairpin.route
  const top = hairpin.at(hairpin.length - 0.5)
  expect(fence.contains([top.point[0], top.y + 0.9, top.point[1]])).toBe(true)
  for (const along of [0.5, hairpin.length / 2]) {
    const {point: [x, z], y} = hairpin.at(along)
    expect(fence.contains([x, y + 0.9, z])).toBe(false)
  }
  for (const [x, z] of climbMouth.path) {
    expect(fence.contains([x, climbMouth.floorY + 0.9, z])).toBe(false)
  }
  // Its boxes are the Bastion’s own, so the Bastion’s fence holds all of it.
  for (const box of fence.boxes) {
    expect(slopGallery.room('bastion').fence.boxes).toContainEqual(box)
  }
})
test('puddled castle stone mirrors the passage through the shared reflection in heavy only, at the level it was laid at, and shades its dry stone like the castle stone', () => {
  const heavy = new PuddledCastleStoneMaterial({
    level: floorY,
    pools: [bastionPool],
    rises: bastionDoorwayRises,
  })
  const fast = new PuddledCastleStoneMaterial({
    level: floorY,
    reflections: false,
  })
  const dry = new CastleStoneMaterial
  try {
    expect(heavy.reflection!.reflector.bounces).toBe(false)
    expect(heavy.outputNode).not.toBeNull()
    expect(fast.reflection).toBeNull()
    expect(fast.reflectionTarget).toBeNull()
    expect(fast.outputNode).toBeNull()
    for (const material of [heavy, fast]) {
      expect(material.level).toBe(floorY)
      expect(material.colorNode).not.toBeNull()
      expect(material.roughnessNode).not.toBeNull()
      expect(material.normalNode).not.toBeNull()
      expect(material.metalness).toBe(0)
      expect(material.envMapIntensity).toBe(dry.envMapIntensity)
    }
  } finally {
    heavy.dispose()
    fast.dispose()
    dry.dispose()
  }
})
