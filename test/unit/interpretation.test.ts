import type {EyePlace} from '../../src/lib/gallery/interpretation/Gaze.ts'
import type {Color} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {afterEach, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import hsl from 'okhsl'
import {Box3, Quaternion, Vector3} from 'three/webgpu'

import eyeRoom from '../../src/lib/gallery/interpretation/eyeRoom.ts'
import feel, {irisHome, irisPalette} from '../../src/lib/gallery/interpretation/feel.ts'
import Gaze, {eyePlaceAt, eyeRadiusOf, placeEye} from '../../src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '../../src/lib/gallery/interpretation/GazeVisuals.ts'
import {irisColorsOf, lightOf} from '../../src/lib/gallery/interpretation/light.ts'
import {saliencyOf} from '../../src/lib/gallery/interpretation/saliency.ts'
import ScanPath from '../../src/lib/gallery/interpretation/ScanPath.ts'
import {trailLength} from '../../src/lib/gallery/interpretation/ScanSpot.ts'

await RAPIER.init()
const defaults = structuredClone(feel)
afterEach(() => {
  Object.assign(feel, defaults)
})
/** A mask `width` × `height`, lit by `lit` at each pixel, by its column and its row from the top. */
const maskOf = (width: number, height: number, lit: (x: number, y: number) => number): WireframeMask => {
  const data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[y * width + x] = lit(x, y)
    }
  }
  return {
    data,
    width,
    height,
  }
}
/** a work 0.8 m wide and 1 m high in a frame reaching 6 cm in front of its middle, its image 2 cm in front */
const work = {
  width: 0.8,
  height: 1,
  imageDepth: 0.02,
  front: 0.06,
}
const viewer = new Vector3(0, 0, 3)
const step = 1 / 60
/** Runs the gaze on for `seconds`, as `active` says, at 60 frames a second. */
const run = (gaze: Gaze, seconds: number, active = true) => {
  for (let frame = 0; frame < Math.round(seconds / step); frame++) {
    gaze.update(step, viewer, active)
  }
}
/** Where the path rests, sampled once a second for `seconds`. */
function rests(path: ScanPath, seconds: number, radius = 0.1) {
  const points: Array<{
    x: number
    y: number
  }> = []
  for (let frame = 0; frame < seconds * 60; frame++) {
    path.update(step, radius)
    if (frame % 60 === 0) {
      points.push({...path.point})
    }
  }
  return points
}
/** The color a uniform holds, packed sRGB. */
const packed = (color: Color) => color.getHex()
/** Which way the eye looks, in the work’s space. */
const gazeOf = (visuals: GazeVisuals) => {
  const forward = new Vector3(0, 0, 1)
  return forward.applyQuaternion(visuals.eye.quaternion)
}
describe('saliency', () => {
  test('lays a grid as square as the work over it, row by row from the bottom', () => {
    const wide = saliencyOf(maskOf(400, 100, () => 0), 10)
    expect(wide.columns).toBe(20)
    expect(wide.rows).toBe(5)
    expect(wide.weights.length).toBe(100)
    // The top half of the picture lit, which the grid’s upper rows hold.
    const top = saliencyOf(maskOf(100, 100, (_, y) => (y < 50 ? 255 : 0)), 4)
    expect([...top.weights.slice(0, 8)].every(weight => weight === 0)).toBe(true)
    expect([...top.weights.slice(8)].every(weight => weight === 1)).toBe(true)
  })
  test('averages the wireframe’s brightness in each cell', () => {
    const half = saliencyOf(maskOf(64, 64, x => (x % 2 ? 255 : 0)), 2)
    for (const weight of half.weights) {
      expect(weight).toBeCloseTo(0.5)
    }
  })
})
describe('scan path', () => {
  test('rolls the same path from the same seed', () => {
    expect(rests(new ScanPath(0.8, 1, 42), 20)).toEqual(rests(new ScanPath(0.8, 1, 42), 20))
    expect(rests(new ScanPath(0.8, 1, 42), 20)).not.toEqual(rests(new ScanPath(0.8, 1, 43), 20))
  })
  test('keeps the middle of its spot inside the work, at least about half its radius from the edges', () => {
    const path = new ScanPath(2, 0.5, 7)
    path.saliency = saliencyOf(maskOf(200, 50, () => 255))
    const radius = 0.1
    let lowest = 1
    for (let frame = 0; frame < 60 * 60; frame++) {
      path.update(step, radius)
      lowest = Math.min(lowest, path.point.x * 2, (1 - path.point.x) * 2, path.point.y * 0.5, (1 - path.point.y) * 0.5)
    }
    expect(lowest).toBeGreaterThanOrEqual(radius * 0.45 - 1e-9)
  })
  test('rests on the busy parts of a work far more than on its plain ones', () => {
    const path = new ScanPath(1, 1, 3)
    // Only the left third is busy.
    path.saliency = saliencyOf(maskOf(90, 90, x => (x < 30 ? 200 : 4)))
    const points = rests(path, 240)
    const busy = points.filter(point => point.x < 0.36).length
    expect(busy / points.length).toBeGreaterThan(0.75)
  })
  test('darts on after resting about as long as it is told, settling again after each glance', () => {
    feel.dwell = 0.5
    const path = new ScanPath(1, 1, 11)
    let glances = 0
    let wasSettled = true
    for (let frame = 0; frame < 60 * 30; frame++) {
      path.update(step, 0.1)
      const settled = path.settled > 0.99
      if (wasSettled && !settled) {
        glances++
      }
      wasSettled = settled
    }
    // About one glance per rest and glance, half a second and a tenth or two each, over 30 s.
    expect(glances).toBeGreaterThan(30)
    expect(glances).toBeLessThan(70)
  })
})
describe('gaze', () => {
  test('pops the eye in looking at whoever watches, then turns it to the work and lights its beam', () => {
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 1)
      gaze.update(step, viewer, true)
      const {eye, beam} = visuals
      expect(eye.scale.x).toBeGreaterThan(0)
      expect(eye.scale.x).toBeLessThan(eyeRadiusOf(Math.sqrt(work.width * work.height)) / 2)
      const forward = gazeOf(visuals)
      expect(forward.dot(viewer.clone().sub(eye.position).normalize())).toBeGreaterThan(0.99)
      expect(beam.uniforms.energy.value).toBe(0)
      run(gaze, feel.appear + 0.2)
      expect(eye.scale.x).toBeCloseTo(Math.min(feel.eyeMax, Math.max(0.035, feel.eyeSize * Math.sqrt(0.8))), 3)
      // It looks at the work now, and the beam runs from in front of its middle to the work’s image.
      forward.copy(gazeOf(visuals))
      expect(forward.z).toBeLessThan(0)
      expect(beam.uniforms.energy.value).toBeGreaterThan(0)
      expect(beam.uniforms.to.value.z).toBeCloseTo(work.imageDepth + 0.003)
      expect(beam.uniforms.from.value.distanceTo(eye.position)).toBeLessThan(eye.scale.x)
      // It floats in front of its frame, over the work or a little past its edges.
      expect(Math.abs(eye.position.x)).toBeLessThan(work.width * (0.5 + feel.beyond) + 0.05)
      expect(Math.abs(eye.position.y)).toBeLessThan(work.height * (0.5 + feel.beyond) + 0.05)
      expect(eye.position.z).toBeGreaterThan(work.front + eye.scale.x)
    } finally {
      visuals.dispose()
    }
  })
  test('shows its spot only once it has the work’s wireframe, fading it in', () => {
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 2)
      run(gaze, feel.appear + 0.2)
      const {spot} = visuals
      expect(spot.uniforms.reveal.value).toBe(0)
      expect(spot.uniforms.spot.value.w).toBe(0)
      gaze.see(maskOf(80, 100, () => 128))
      run(gaze, 0.1)
      expect(spot.uniforms.reveal.value).toBeGreaterThan(0.2)
      expect(spot.uniforms.reveal.value).toBeLessThan(0.6)
      run(gaze, 0.3)
      expect(spot.uniforms.reveal.value).toBe(1)
      expect(spot.uniforms.spot.value.w).toBeGreaterThan(0)
      // Its middle lies on the work, its radius a share of the work’s shorter side.
      const {x, y, z} = spot.uniforms.spot.value
      expect(Math.abs(x)).toBeLessThan(work.width / 2)
      expect(Math.abs(y)).toBeLessThan(work.height / 2)
      expect(z).toBeLessThanOrEqual(feel.spot * work.width + 1e-9)
      expect(z).toBeGreaterThan(feel.spot * work.width * 0.85)
    } finally {
      visuals.dispose()
    }
  })
  test('leaves a trail of the spots it moved on from, fading with their age', () => {
    feel.dwell = 0.2
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 3)
      gaze.see(maskOf(80, 100, () => 128))
      run(gaze, 4)
      const shares = visuals.spot.trail.map(spot => spot.w)
      expect(shares.length).toBe(trailLength)
      expect(shares.filter(share => share > 0).length).toBeGreaterThan(4)
      // The oldest fade the most.
      expect(shares[0]).toBeLessThan(shares.at(-1)!)
      feel.afterglow = 0
      run(gaze, step)
      expect(visuals.spot.trail.every(spot => spot.w === 0)).toBe(true)
    } finally {
      visuals.dispose()
    }
  })
  test('glances at whoever watches now and then, its beam going out meanwhile', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4)
      run(gaze, feel.appear + 0.1)
      let looked = false
      let dark = false
      for (let frame = 0; frame < 60 * 10; frame++) {
        gaze.update(step, viewer, true)
        const forward = gazeOf(visuals)
        if (!(forward.dot(viewer.clone().sub(visuals.eye.position).normalize()) > 0.99)) {
          continue
        }
        looked = true
        dark ||= visuals.beam.uniforms.energy.value < 1e-3
      }
      expect(looked).toBe(true)
      expect(dark).toBe(true)
    } finally {
      visuals.dispose()
    }
  })
  test('vanishes once the caption is written, unless it is written again meanwhile', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5)
      run(gaze, feel.minimum)
      run(gaze, feel.vanish / 2, false)
      expect(gaze.gone).toBe(false)
      expect(visuals.beam.uniforms.energy.value).toBe(0)
      run(gaze, 0.5)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      run(gaze, feel.vanish + step, false)
      expect(gaze.gone).toBe(true)
      expect(visuals.eye.scale.x).toBeCloseTo(0)
    } finally {
      visuals.dispose()
    }
  })
  test('stays as long as the feel’s minimum, however soon the caption is written', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      // Written right as the eye popped in, it skims on until its minimum is up, then shrinks away at its own pace.
      const gaze = new Gaze(visuals, work, 12)
      run(gaze, feel.minimum - 0.1, false)
      expect(gaze.gone).toBe(false)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      expect(visuals.eye.scale.x).toBeCloseTo(eyeRadiusOf(Math.sqrt(work.width * work.height)), 3)
      run(gaze, 0.1 + feel.vanish - 0.05, false)
      expect(gaze.gone).toBe(false)
      run(gaze, 0.05 + step, false)
      expect(gaze.gone).toBe(true)
    } finally {
      visuals.dispose()
    }
    // Without a minimum, it shrinks away as soon as the caption is written.
    feel.minimum = 0
    const quick = new GazeVisuals
    try {
      const gaze = new Gaze(quick, work, 13)
      run(gaze, feel.vanish + step, false)
      expect(gaze.gone).toBe(true)
    } finally {
      quick.dispose()
    }
  })
  test('sizes the eye by the work, within 3.5 cm and the most the feel allows', () => {
    feel.eyeSize = 0.1
    feel.eyeMax = 0.075
    expect(eyeRadiusOf(0.2)).toBe(0.035)
    expect(eyeRadiusOf(0.6)).toBeCloseTo(0.06)
    expect(eyeRadiusOf(2)).toBe(0.075)
    feel.eyeMax = 0.15
    expect(eyeRadiusOf(2)).toBeCloseTo(0.15)
    feel.eyeMax = 0.02
    expect(eyeRadiusOf(0.2)).toBe(0.02)
  })
  test('glows in the light the work lacks, as the feel has it, once it knows the work’s hues', () => {
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 7)
      run(gaze, step)
      expect(packed(visuals.beam.uniforms.color.value)).toBe(hsl.integer(feel.light.hue, feel.light.saturation, feel.light.lightness))
      gaze.tint({
        dominant: 30,
        absent: 120,
      })
      run(gaze, step)
      const absent = hsl.integer(120, feel.light.saturation, feel.light.lightness)
      for (const uniform of [visuals.beam.uniforms.color, visuals.spot.uniforms.color, visuals.eye.uniforms.light]) {
        expect(packed(uniform.value)).toBe(absent)
      }
      // A new light from the review takes over at once.
      feel.light = {
        ...feel.light,
        lightness: 50,
      }
      run(gaze, step)
      expect(packed(visuals.spot.uniforms.color.value)).toBe(hsl.integer(120, feel.light.saturation, 50))
      // The iris turns as far toward the light as told, keeping its green when told not to.
      expect(packed(visuals.eye.uniforms.irisOuter.value)).toBe(irisColorsOf(120, feel.irisHue).outer)
      feel.irisHue = 0
      run(gaze, step)
      expect(packed(visuals.eye.uniforms.irisOuter.value)).toBe(hsl.integer(...irisPalette.outer))
      feel.irisHue = 1
      run(gaze, step)
      expect(packed(visuals.eye.uniforms.irisOuter.value)).toBe(hsl.integer(irisPalette.outer[0] + 120 - irisHome, irisPalette.outer[1], irisPalette.outer[2]))
    } finally {
      visuals.dispose()
    }
  })
  test('shows a wireframe once, however often it is told to', () => {
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 8)
      const mask = maskOf(8, 10, () => 255)
      gaze.see(mask)
      const shown = visuals.spot.material.colorNode
      const texture = (visuals.spot as unknown as {mask: unknown}).mask
      gaze.see(mask)
      expect((visuals.spot as unknown as {mask: unknown}).mask).toBe(texture)
      gaze.see(maskOf(8, 10, () => 0))
      expect((visuals.spot as unknown as {mask: unknown}).mask).not.toBe(texture)
      // The same material, its texture swapped, which keeps its pipeline.
      expect(visuals.spot.material.colorNode).toBe(shown)
    } finally {
      visuals.dispose()
    }
  })
})
describe('eye place', () => {
  const size = Math.sqrt(work.width * work.height)
  test('lies anywhere in front of the work from a tenth past its edges, as near or far as each work rolls', () => {
    const lowest = placeEye(work, [0, 0, 0, 0, 0, 0])
    expect(lowest.roll).toBe('beyond')
    expect(lowest.home.x).toBeCloseTo(-work.width * (0.5 + feel.beyond))
    expect(lowest.home.y).toBeCloseTo(-work.height * (0.5 + feel.beyond))
    expect(lowest.home.z).toBeCloseTo(work.front + feel.out * size * (1 - feel.outSpread))
    const highest = placeEye(work, [1, 1, 1, 1, 1, 1])
    expect(highest.home.x).toBeCloseTo(work.width * (0.5 + feel.beyond))
    expect(highest.home.y).toBeCloseTo(work.height * (0.5 + feel.beyond))
    expect(highest.home.z).toBeCloseTo(work.front + feel.out * size * (1 + feel.outSpread))
    // Each work rolls its own, over the work and past each of its edges.
    const homes = Array.from({length: 24}, (_, index) => {
      const visuals = new GazeVisuals
      try {
        return (new Gaze(visuals, work, index + 1) as unknown as {place: EyePlace}).place.home
      } finally {
        visuals.dispose()
      }
    })
    const quadrants = new Set(homes.map(home => `${Math.sign(home.x)} ${Math.sign(home.y)}`))
    expect(quadrants.size).toBe(4)
    expect(homes.some(home => Math.abs(home.x) > work.width / 2 || Math.abs(home.y) > work.height / 2)).toBe(true)
    expect(homes.some(home => Math.abs(home.x) < work.width / 2 && Math.abs(home.y) < work.height / 2)).toBe(true)
  })
  test('rolls again within the work’s edges where it had no room, and lies in front of its middle where it had none there either', () => {
    const asked: Array<EyePlace> = []
    const nowhere = placeEye({
      ...work,
      fits: place => {
        asked.push(place)
        return false
      },
    }, [0, 0.5, 0.5, 0, 1, 0.5])
    expect(nowhere.roll).toBe('middle')
    expect(asked.length).toBe(2)
    expect(asked[1].home.x).toBeCloseTo(-work.width * (0.5 - feel.within))
    expect(asked[1].home.y).toBeCloseTo(work.height * (0.5 - feel.within))
    expect(nowhere.home.x).toBeCloseTo(0)
    expect(nowhere.home.y).toBeCloseTo(0)
    expect(nowhere.home.z).toBeCloseTo(work.front + feel.out * size)
    // Room only over the work, as far out as `out`: the first roll lies past its left edge, the second over it.
    const within = placeEye({
      ...work,
      fits: ({home}) => Math.abs(home.x) <= work.width / 2 && Math.abs(home.y) <= work.height / 2,
    }, [0, 0.5, 0.5, 0.25, 0.75, 1])
    expect(within.roll).toBe('within')
    expect(within.home.x).toBeCloseTo(work.width * (feel.within + 0.25 * (1 - 2 * feel.within) - 0.5))
    expect(within.home.z).toBeCloseTo(work.front + feel.out * size * (1 + feel.outSpread))
    // Where the first roll has room, it asks no further.
    asked.length = 0
    expect(placeEye({
      ...work,
      fits: place => {
        asked.push(place)
        return true
      },
    }, [0.3, 0.6, 0.5, 0, 0, 0]).roll).toBe('beyond')
    expect(asked.length).toBe(1)
  })
  test('keeps the eye within the box it has room for, drifting about and leaning after what it looks at', () => {
    feel.lean = 0.4
    feel.wander = 0.1
    feel.glanceEvery = 0
    for (const seed of [9, 10, 11]) {
      const visuals = new GazeVisuals
      try {
        let taken: EyePlace | undefined
        const gaze = new Gaze(visuals, {
          ...work,
          fits: place => {
            taken = place
            return true
          },
        }, seed)
        gaze.see(maskOf(80, 100, (x, y) => (x + y) % 7 * 40))
        // Inside the box but for the room it keeps to spare.
        const kept = taken!.bounds.clone().expandByScalar(-0.05 + 1e-9)
        let outside = 0
        for (let frame = 0; frame < 60 * 20; frame++) {
          gaze.update(step, viewer, true)
          const diameter = visuals.eye.scale.x * 2
          const ball = new Box3
          ball.setFromCenterAndSize(visuals.eye.position, new Vector3(diameter, diameter, diameter))
          outside += kept.containsBox(ball) ? 0 : 1
        }
        expect(outside).toBe(0)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('has room where nothing but sensors and the work’s own frame stands in the box it keeps within or in its beam’s way', () => {
    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    })
    try {
      // A work hanging at 1.5 m, facing −x, on a wall 15 cm behind its middle, with a wall standing out of that one 15 cm past its right edge.
      const position = [2, 1.5, -3] as const
      const rotation = -Math.PI / 2
      const turn = new Quaternion
      turn.setFromAxisAngle(new Vector3(0, 1, 0), rotation)
      const fixed = () => world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...position).setRotation(turn))
      const room = fixed()
      world.createCollider(RAPIER.ColliderDesc.cuboid(3, 2, 0.05).setTranslation(0, 0, -0.2), room)
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.05, 2, 2).setTranslation(work.width / 2 + 0.2, 0, 1.85), room)
      const own = fixed()
      world.createCollider(RAPIER.ColliderDesc.cuboid(work.width / 2 + 0.05, work.height / 2 + 0.05, 0.08).setTranslation(0, 0, -0.02), own)
      world.step()
      const physics = {
        rapier: RAPIER,
        world,
      }
      const fits = eyeRoom(physics, [...position], rotation, work, own)
      const middle = eyePlaceAt(work, 0.5, 0.5, feel.out)
      expect(fits(middle)).toBe(true)
      expect(fits(eyePlaceAt(work, -0.1, 0.9, feel.out))).toBe(true)
      expect(fits(eyePlaceAt(work, 1.1, 0.5, feel.out))).toBe(false)
      // Its beam would end in the work’s own frame, unless that leaves it room.
      expect(eyeRoom(physics, [...position], rotation, work)(middle)).toBe(false)
      // A ball between it and the work’s middle is in its beam’s way, unless it is a sensor.
      const ball = world.createCollider(RAPIER.ColliderDesc.ball(0.05).setTranslation(0, 0, 0.2), room)
      world.step()
      expect(fits(middle)).toBe(false)
      ball.setSensor(true)
      world.step()
      expect(fits(middle)).toBe(true)
    } finally {
      world.free()
    }
  })
})
describe('light', () => {
  const light = {
    hue: 220,
    saturation: 100,
    lightness: 70,
  }
  test('takes the hue the work lacks', () => {
    const shown = lightOf(light, {
      dominant: 300,
      absent: 40,
    })
    expect(shown.hue).toBe(40)
    expect(shown.color).toBe(hsl.integer(40, 100, 70))
    expect(lightOf(light, {
      dominant: 10,
      absent: 370,
    }).hue).toBe(10)
  })
  test('keeps its own hue on a work without color to speak of', () => {
    expect(lightOf(light).hue).toBe(220)
    expect(lightOf(light).color).toBe(hsl.integer(220, 100, 70))
  })
  test('turns the iris toward the light’s hue the shorter way round, as far as told', () => {
    const own = irisColorsOf(30, 0)
    expect(own.outer).toBe(hsl.integer(...irisPalette.outer))
    // From its home at 145° to 30°, the shorter way is back by 115°.
    expect(irisColorsOf(30, 1).outer).toBe(hsl.integer(irisPalette.outer[0] - 115, irisPalette.outer[1], irisPalette.outer[2]))
    expect(irisColorsOf(30, 0.5).inner).toBe(hsl.integer(irisPalette.inner[0] - 57.5, irisPalette.inner[1], irisPalette.inner[2]))
    // From 145° to 300°, the shorter way is forward by 155°.
    expect(irisColorsOf(300, 1).limbus).toBe(hsl.integer(irisPalette.limbus[0] + 155, irisPalette.limbus[1], irisPalette.limbus[2]))
  })
})
describe('gaze visuals', () => {
  test('wait for the next gaze once released, showing nothing', () => {
    const visuals = GazeVisuals.take()
    const gaze = new Gaze(visuals, work, 6)
    gaze.see(maskOf(8, 10, () => 255))
    run(gaze, 2)
    expect(visuals.eye.scale.x).toBeGreaterThan(0)
    visuals.release()
    expect(visuals.eye.scale.x).toBe(0)
    expect(visuals.beam.uniforms.energy.value).toBe(0)
    expect(visuals.spot.uniforms.reveal.value).toBe(0)
    expect(visuals.spot.trail.every(spot => spot.w === 0)).toBe(true)
    expect(GazeVisuals.take()).toBe(visuals)
    const another = GazeVisuals.take()
    expect(another).not.toBe(visuals)
    visuals.dispose()
    another.dispose()
  })
  test('free the wireframe they showed as they show another or none', () => {
    const visuals = new GazeVisuals
    const disposed: Array<string> = []
    try {
      visuals.spot.show(maskOf(4, 4, () => 255))
      const first = (visuals.spot as unknown as {mask: {addEventListener: (type: string, listener: () => void) => void}}).mask
      first.addEventListener('dispose', () => disposed.push('first'))
      visuals.spot.show(maskOf(2, 2, () => 0))
      expect(disposed).toEqual(['first'])
    } finally {
      visuals.dispose()
    }
  })
  test('the beam’s cone is capped where it meets the work', () => {
    const visuals = new GazeVisuals
    try {
      const {geometry} = visuals.beam
      // 32 sides of two triangles each, and as many in the cap.
      expect(geometry.index!.count).toBe(32 * 9)
      expect(geometry.getAttribute('position').count).toBe(65)
      expect(visuals.beam.frustumCulled).toBe(false)
    } finally {
      visuals.dispose()
    }
  })
})
