import type {EyePlace, GazeMoment} from '../../src/lib/gallery/interpretation/Gaze.ts'
import type {Color} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {afterEach, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {clamp} from 'math'
import hsl from 'okhsl'
import {Box3, Quaternion, Vector3} from 'three/webgpu'

import Eyelid from '../../src/eye_arrivals/Eyelid.ts'
import {eyeArrivals} from '../../src/eye_arrivals/index.ts'
import Liquid from '../../src/eye_arrivals/Liquid.ts'
import eyeRoom from '../../src/lib/gallery/interpretation/eyeRoom.ts'
import feel, {irisHome, irisPalette} from '../../src/lib/gallery/interpretation/feel.ts'
import Gaze, {eyePlaceAt, eyeRadiusOf, placeEye} from '../../src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '../../src/lib/gallery/interpretation/GazeVisuals.ts'
import {irisColorsOf, lightOf} from '../../src/lib/gallery/interpretation/light.ts'
import {saliencyOf} from '../../src/lib/gallery/interpretation/saliency.ts'
import ScanPath from '../../src/lib/gallery/interpretation/ScanPath.ts'
import {trailLength} from '../../src/lib/gallery/interpretation/ScanSpot.ts'
import perceptualDistance from '../../src/lib/perceptualDistance.ts'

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
/** the arrival every gaze here pops in by, and vanishes by where that matters, whichever the seed of this run rolls */
const arrival = new Liquid
const step = 1 / 60
/** Runs the gaze on for `seconds`, as `active` says, at 60 frames a second. */
const run = (gaze: Gaze, seconds: number, active = true) => {
  for (let frame = 0; frame < Math.round(seconds / step); frame++) {
    gaze.update(step, viewer, active)
  }
}
/** Runs the gaze on, the caption written, until it is done, and tells how many seconds that took. */
const runOut = (gaze: Gaze) => {
  let seconds = 0
  while (!gaze.done) {
    gaze.update(step, viewer, false)
    seconds += step
    expect(seconds).toBeLessThan(60)
  }
  return seconds
}
/** the work’s X-ray, which lights the eye’s beam */
const xray = maskOf(80, 100, () => 128)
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
  test('looks at the work’s middle first and at its region of interest second, if it knows it by then and it lies far enough off', () => {
    /** Runs the path on until it lands on its next spot, giving up after 10 s, and tells where it rests then. */
    const nextRest = (path: ScanPath, radius = 0.1) => {
      for (let frame = 0; frame < 600 && !path.dart; frame++) {
        path.update(step, radius)
      }
      for (let frame = 0; frame < 600 && path.dart; frame++) {
        path.update(step, radius)
      }
      return {...path.point}
    }
    const known = new ScanPath(0.8, 1, 21)
    expect(known.point).toEqual({
      x: 0.5,
      y: 0.5,
    })
    known.interest = {
      x: 0.3,
      y: 0.8,
    }
    const second = nextRest(known)
    expect(known.darts).toBe(1)
    expect(second.x).toBeCloseTo(0.3, 2)
    expect(second.y).toBeCloseTo(0.8, 2)
    // Where it comes to know it only once it darted on from the middle, it skims on as it would have.
    const late = new ScanPath(0.8, 1, 21)
    const unknown = new ScanPath(0.8, 1, 21)
    const lateFirst = nextRest(late)
    expect(lateFirst).toEqual(nextRest(unknown))
    late.interest = {
      x: 0.3,
      y: 0.8,
    }
    expect(nextRest(late)).toEqual(nextRest(unknown))
    // So close to the middle that it looked at it there already, it skims on as it would have too.
    const near = new ScanPath(0.8, 1, 21)
    near.interest = {
      x: 0.52,
      y: 0.49,
    }
    expect(nextRest(near)).toEqual(nextRest(new ScanPath(0.8, 1, 21)))
    // At the work’s edge, it looks at it from as far in as any spot.
    const edge = new ScanPath(0.8, 1, 21)
    edge.interest = {
      x: 0.98,
      y: 0.02,
    }
    const kept = nextRest(edge, 0.2)
    expect(kept.x).toBeCloseTo(1 - 0.2 / 0.8 * 0.45, 2)
    expect(kept.y).toBeCloseTo(0.2 * 0.45, 2)
  })
  test('looks about at random before it knows where the work is busy, though no glance much shorter than it would rather skip, also from a corner it keeps to', () => {
    feel.dwell = 0.2
    // a spot so wide on a work so small that it keeps well inside the work, so many a roll lands past an edge
    const path = new ScanPath(0.3, 0.3, 9)
    const distances: Array<number> = []
    let darting = false
    for (let frame = 0; frame < 60 * 60; frame++) {
      path.update(step, 0.25)
      if (path.dart && !darting) {
        distances.push(path.dart.distance)
      }
      darting = Boolean(path.dart)
    }
    expect(distances.length).toBeGreaterThan(50)
    expect(Math.min(...distances)).toBeGreaterThanOrEqual(0.06)
  })
  test('held, it lands on its spot and darts on no more, resting there a while once let go', () => {
    feel.dwell = 0.3
    const path = new ScanPath(1, 1, 5)
    for (let frame = 0; frame < 600 && !path.dart; frame++) {
      path.update(step, 0.1)
    }
    expect(path.dart).toBeDefined()
    // Held mid-dart, it lands all the same.
    for (let frame = 0; frame < 60; frame++) {
      path.update(step, 0.1, false)
    }
    expect(path.dart).toBeUndefined()
    let darted = false
    for (let frame = 0; frame < 600; frame++) {
      path.update(step, 0.1, false)
      darted ||= path.dart !== undefined
    }
    expect(darted).toBe(false)
    let rested = 0
    while (!path.dart && rested < 10) {
      path.update(step, 0.1)
      rested += step
    }
    expect(rested).toBeGreaterThanOrEqual(feel.dwell * 0.5 - 1e-9)
    expect(rested).toBeLessThan(10)
  })
})
describe('gaze', () => {
  test('pops the eye in out of the work’s image behind where it floats, iris first, the painting moving round it, to look at the work’s middle from its place, also where it perceives whoever watches, and lights its beam', () => {
    feel.drift = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 1, Infinity, arrival)
      gaze.see(xray)
      const radius = eyeRadiusOf(Math.sqrt(work.width * work.height))
      gaze.update(step, viewer, true)
      const {beam, eye, surface} = visuals
      // Wholly behind the image at first, which begins to swell.
      expect(eye.scale.x).toBe(0)
      expect(eye.position.z).toBeLessThan(work.imageDepth - radius)
      expect(surface.visible).toBe(true)
      expect(beam.uniforms.energy.value).toBe(0)
      // Breaking out of it, iris first, the painting moving round where it does, on the image.
      run(gaze, arrival.breach + 0.1 - step)
      expect(eye.scale.x).toBeGreaterThan(radius * 0.9)
      expect(eye.position.z).toBeGreaterThan(work.imageDepth)
      expect(gazeOf(visuals).z).toBeGreaterThan(0.99)
      expect(surface.position.x).toBeCloseTo(eye.position.x, 6)
      expect(surface.position.y).toBeCloseTo(eye.position.y, 6)
      expect(Math.abs(surface.position.x)).toBeLessThan(work.width / 2)
      expect(Math.abs(surface.position.y)).toBeLessThan(work.height / 2)
      expect(surface.position.z).toBeGreaterThan(work.imageDepth)
      expect(surface.scale.x).toBeCloseTo(radius, 6)
      expect(beam.uniforms.energy.value).toBe(0)
      // Out at its place as it is done popping in, it looks at the work’s middle, which it rests on first, the painting still.
      run(gaze, arrival.appear - arrival.breach - 0.1 + step)
      const middle = new Vector3(0, 0, work.imageDepth)
      expect(gazeOf(visuals).dot(middle.sub(eye.position).normalize())).toBeGreaterThan(0.999)
      run(gaze, 0.2)
      expect(surface.visible).toBe(false)
      expect(visuals.droplets.visible).toBe(false)
      expect(eye.scale.x).toBeCloseTo(clamp(feel.eyeSize * Math.sqrt(0.8), 0.035, feel.eyeMax), 3)
      // It looks at the work now, and the beam runs from in front of its middle to the work’s image.
      const forward = gazeOf(visuals)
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
  test('has the eye vanish back into the work’s image the way its departure has it, whichever way it came, after it looked at whoever watches a last time', () => {
    feel.glanceEvery = 0
    // Resting on the work’s middle all along, so it has no dart to land first.
    feel.dwell = 100
    for (const Departure of Object.values(eyeArrivals)) {
      const own = new Departure
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 3, Infinity, arrival, own)
        gaze.see(xray)
        const radius = eyeRadiusOf(Math.sqrt(work.width * work.height))
        const {eye, surface} = visuals
        runOut(gaze)
        run(gaze, feel.farewell - 2 * step, false)
        // Looking at whoever watches a last time, out at its place.
        expect(gazeOf(visuals).dot(viewer.clone().sub(eye.position).normalize())).toBeGreaterThan(0.99)
        expect(eye.position.z).toBeGreaterThan(work.front + radius)
        expect(surface.visible).toBe(false)
        // Swallowed, it stands behind the image, which moves on until it has vanished.
        run(gaze, own.plunge + 0.1, false)
        expect(eye.scale.x).toBe(0)
        expect(eye.position.z).toBeLessThan(work.imageDepth)
        expect(surface.visible).toBe(true)
        expect(Math.abs(surface.position.x)).toBeLessThan(work.width / 2)
        expect(Math.abs(surface.position.y)).toBeLessThan(work.height / 2)
        // Vanished, nothing of it draws until it is gone a moment later, which has the name plate roll.
        run(gaze, own.vanish - own.plunge, false)
        expect(eye.scale.x).toBe(0)
        expect(surface.visible).toBe(false)
        expect(gaze.gone).toBe(false)
        run(gaze, feel.plateDelay - 0.15, false)
        expect(gaze.gone).toBe(false)
        run(gaze, 0.15, false)
        expect(gaze.gone).toBe(true)
        expect(eye.scale.x).toBe(0)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('looks about the work and glances at whoever watches with its beam out until the work’s X-ray is there, then lights its beam', () => {
    feel.glanceEvery = 2
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 2, Infinity, arrival)
      const {beam, eye, spot} = visuals
      const told: Array<GazeMoment['kind']> = []
      for (let frame = 0; frame < 12 / step; frame++) {
        gaze.update(step, viewer, true)
        told.push(...gaze.moments.map(({kind}) => kind))
        expect(gaze.power).toBe(0)
        expect(beam.uniforms.energy.value).toBe(0)
        expect(eye.uniforms.power.value).toBe(0)
        expect(spot.uniforms.spot.value.w).toBe(0)
        expect(spot.trail.every(sample => sample.w === 0)).toBe(true)
      }
      expect(told[0]).toBe('appear')
      expect(told.filter(kind => kind === 'dart').length).toBeGreaterThan(5)
      expect(told.filter(kind => kind === 'glance').length).toBeGreaterThan(1)
      // Popped in already, its beam lights within a moment, wherever it looks.
      feel.glanceEvery = 0
      run(gaze, feel.glanceFor)
      gaze.see(xray)
      run(gaze, 0.1)
      expect(gaze.power).toBeGreaterThan(0.1)
      expect(gaze.power).toBeLessThan(0.6)
      run(gaze, 0.2)
      expect(gaze.power).toBe(1)
      expect(eye.uniforms.power.value).toBe(1)
      expect(beam.uniforms.energy.value).toBeGreaterThan(0)
      // The spot’s middle lies on the work, its radius a share of the work’s shorter side.
      const {w, x, y, z} = spot.uniforms.spot.value
      expect(w).toBe(1)
      expect(Math.abs(x)).toBeLessThan(work.width / 2)
      expect(Math.abs(y)).toBeLessThan(work.height / 2)
      expect(z).toBeLessThanOrEqual(feel.spot * work.width + 1e-9)
      expect(z).toBeGreaterThan(feel.spot * work.width * 0.85)
    } finally {
      visuals.dispose()
    }
  })
  test('looks at the work’s region of interest right after its middle, the crop running down the work from its top', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 7, Infinity, arrival)
      gaze.heed({
        x: 0.25,
        y: 0.2,
        radius: 0.3,
      })
      const {spot} = visuals
      gaze.update(step, viewer, true)
      expect(Math.hypot(spot.uniforms.spot.value.x, spot.uniforms.spot.value.y)).toBeLessThan(0.005)
      let landed = false
      for (let frame = 0; frame < 60 * 10 && !landed; frame++) {
        gaze.update(step, viewer, true)
        landed = gaze.moments.some(({kind}) => kind === 'land')
      }
      expect(landed).toBe(true)
      // a quarter across the work from its left edge and a fifth down it from its top
      expect(spot.uniforms.spot.value.x).toBeCloseTo(-0.25 * work.width, 2)
      expect(spot.uniforms.spot.value.y).toBeCloseTo(0.3 * work.height, 2)
    } finally {
      visuals.dispose()
    }
  })
  test('leaves a trail of the spots it moved on from, fading with their age', () => {
    feel.dwell = 0.2
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 3, Infinity, arrival)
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
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
      gaze.see(xray)
      run(gaze, arrival.appear + 0.1)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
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
  test('glances only at whoever it perceives: within its perception, in front of the work, in sight and looking its way', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    /** How often the eye glances at whoever watches at `watcher` in 10 s of skimming, seeing them as `sees` has it, while they are `looking` its way or not. */
    const glancesAt = (watcher: Vector3, {looking, sees}: {
      looking?: boolean
      sees?: () => boolean
    } = {}) => {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, {
          ...work,
          sees,
        }, 4, Infinity, arrival)
        let glances = 0
        for (let frame = 0; frame < 60 * 10; frame++) {
          gaze.update(step, watcher, true, looking)
          glances += gaze.moments.filter(({kind}) => kind === 'glance').length
        }
        return glances
      } finally {
        visuals.dispose()
      }
    }
    expect(glancesAt(new Vector3(0, 0, 3))).toBeGreaterThan(0)
    expect(glancesAt(new Vector3(0, 0, feel.perception + 1))).toBe(0)
    // Within reach as the crow flies, but farther to walk, off to the side and up.
    const aside = new Vector3(6, 1.5, 5)
    expect(aside.length()).toBeLessThan(feel.perception - 1)
    expect(glancesAt(aside)).toBe(0)
    // behind the wall the work hangs on
    expect(glancesAt(new Vector3(0.5, 0, -3))).toBe(0)
    // with something in the way
    expect(glancesAt(new Vector3(0, 0, 3), {sees: () => false})).toBe(0)
    // looking elsewhere, the eye out of their view
    expect(glancesAt(new Vector3(0, 0, 3), {looking: false})).toBe(0)
  })
  test('perceives whoever watches as far from the work’s middle, wherever on the work the eye floats', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    // half a meter short of its perception to walk from the work’s middle, but farther from an eye floating high or low on the work, which counts threefold
    const watcher = new Vector3(0, 0, work.imageDepth + feel.perception - 0.5)
    /** how many of the eyes floated farther than that from whoever watches, which perceive them all the same */
    let fartherOff = 0
    for (let seed = 1; seed <= 8; seed++) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, seed, Infinity, arrival)
        let glances = 0
        for (let frame = 0; frame < 60 * 10; frame++) {
          gaze.update(step, watcher, true)
          glances += gaze.moments.filter(({kind}) => kind === 'glance').length
        }
        fartherOff += perceptualDistance(visuals.eye.position, watcher) > feel.perception ? 1 : 0
        expect(glances).toBeGreaterThan(0)
      } finally {
        visuals.dispose()
      }
    }
    expect(fartherOff).toBeGreaterThan(0)
  })
  test('turns back to the work from a glance as it loses whoever watches, and looks at the work’s middle as it pops in, perceiving them or not', () => {
    feel.glanceEvery = 1
    feel.drift = 0
    // Whoever watches walks away while it glances at them, or looks away.
    for (const [watcher, looking] of [[new Vector3(3, 0, feel.perception + 4), true], [viewer, false]] as const) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
        gaze.see(xray)
        const middle = new Vector3(0, 0, work.imageDepth)
        run(gaze, arrival.appear)
        // Popped in, it looks at the work’s middle rather than at whoever watches.
        expect(gazeOf(visuals).dot(middle.clone().sub(visuals.eye.position).normalize())).toBeGreaterThan(0.999)
        for (let frame = 0; frame < 60 * 10 && !gaze.moments.some(({kind}) => kind === 'glance'); frame++) {
          gaze.update(step, viewer, true)
        }
        expect(gaze.moments.some(({kind}) => kind === 'glance')).toBe(true)
        run(gaze, 0.1)
        for (let frame = 0; frame < 30; frame++) {
          gaze.update(step, watcher, true, looking)
        }
        expect(gaze.power).toBeGreaterThan(0.5)
        expect(gazeOf(visuals).dot(watcher.clone().sub(visuals.eye.position).normalize())).toBeLessThan(0.9)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('turns away gently from whoever watches as it loses them amid a glance, and glances at them again once they are back', () => {
    feel.glanceEvery = 1
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
      gaze.see(xray)
      const toward = () => gazeOf(visuals).dot(viewer.clone().sub(visuals.eye.position).normalize())
      const glance = () => {
        for (let frame = 0; frame < 60 * 10 && toward() < 0.9999; frame++) {
          gaze.update(step, viewer, true)
        }
        expect(toward()).toBeGreaterThan(0.9999)
      }
      run(gaze, arrival.appear)
      expect(toward()).toBeLessThan(0)
      glance()
      const far = new Vector3(0, 0, feel.perception + 2)
      const from = gazeOf(visuals)
      let last = from
      let sharpest = 0
      for (let frame = 0; frame < 60; frame++) {
        gaze.update(step, far, true)
        const now = gazeOf(visuals)
        sharpest = Math.max(sharpest, now.angleTo(last))
        last = now
      }
      expect(last.angleTo(from)).toBeGreaterThan(Math.PI / 2)
      expect(sharpest).toBeLessThan(Math.PI / 4)
      glance()
    } finally {
      visuals.dispose()
    }
  })
  test('once done, looks at whoever watches a last time, its beam going out, and vanishes, also where the caption is written anew meanwhile', () => {
    feel.glanceEvery = 0
    for (const again of [false, true]) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 5, Infinity, arrival, arrival)
        gaze.see(xray)
        run(gaze, feel.minimum)
        expect(gaze.done).toBe(false)
        expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
        runOut(gaze)
        expect(gaze.moments.map(({kind}) => kind)).toContain('glance')
        run(gaze, feel.farewell - 2 * step, again)
        expect(gazeOf(visuals).dot(viewer.clone().sub(visuals.eye.position).normalize())).toBeGreaterThan(0.999)
        expect(visuals.beam.uniforms.energy.value).toBeCloseTo(0, 6)
        expect(visuals.eye.scale.x).toBeCloseTo(eyeRadiusOf(Math.sqrt(work.width * work.height)), 6)
        run(gaze, arrival.vanish + feel.plateDelay + 3 * step, again)
        expect(gaze.done).toBe(true)
        expect(gaze.gone).toBe(true)
        expect(visuals.eye.scale.x).toBe(0)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('lands on its spot before it is done, and just keeps looking at whoever watches where it glances at them by then', () => {
    feel.glanceEvery = 0
    feel.minimum = 3
    feel.dwell = 0.2
    // Darting most of the time, so many a minimum runs out amid a dart.
    feel.saccade = 0.4
    let darting = 0
    for (let seed = 1; seed <= 12; seed++) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, seed, Infinity, arrival)
        gaze.see(xray)
        const told: Array<GazeMoment['kind']> = []
        const watch = (active: boolean) => {
          gaze.update(step, viewer, active)
          told.push(...gaze.moments.map(({kind}) => kind))
        }
        for (let frame = 0; frame < 3 / step; frame++) {
          watch(true)
        }
        darting += told.findLast(kind => kind === 'dart' || kind === 'land') === 'dart' ? 1 : 0
        while (!gaze.done) {
          watch(false)
        }
        expect(told.at(-1)).toBe('glance')
        expect(told.findLast(kind => kind === 'dart' || kind === 'land')).toBe('land')
      } finally {
        visuals.dispose()
      }
    }
    expect(darting).toBeGreaterThan(2)
    feel.glanceEvery = 1
    feel.glanceFor = 1
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival, arrival)
      gaze.see(xray)
      while (gaze.power > 0 || (gaze as unknown as {scanned: number}).scanned < feel.minimum || (gaze as unknown as {glanced: string}).glanced !== 'away') {
        gaze.update(step, viewer, true)
      }
      const toward = () => gazeOf(visuals).dot(viewer.clone().sub(visuals.eye.position).normalize())
      const told: Array<GazeMoment['kind']> = []
      expect(toward()).toBeGreaterThan(0.999)
      for (let frame = 0; frame < Math.round(feel.farewell / step); frame++) {
        gaze.update(step, viewer, false)
        told.push(...gaze.moments.map(({kind}) => kind))
        expect(toward()).toBeGreaterThan(0.999)
      }
      expect(gaze.done).toBe(true)
      expect(told.filter(kind => kind !== 'leave')).toEqual([])
    } finally {
      visuals.dispose()
    }
  })
  test('looks at the work’s middle a last time instead of at whoever watches where it perceives nobody', () => {
    feel.glanceEvery = 0
    // too far off, or looking elsewhere
    for (const [watcher, looking] of [[new Vector3(2, 0, feel.perception + 2), true], [viewer, false]] as const) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
        gaze.see(xray)
        while (!gaze.done) {
          gaze.update(step, watcher, false, looking)
        }
        for (let frame = 0; frame < Math.round(feel.farewell / step) - 2; frame++) {
          gaze.update(step, watcher, false, looking)
        }
        const middle = new Vector3(0, 0, work.imageDepth)
        expect(gazeOf(visuals).dot(middle.sub(visuals.eye.position).normalize())).toBeGreaterThan(0.999)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('skims on however close whoever it perceives stands, only glancing at them now and then', () => {
    feel.glanceEvery = 2
    feel.glanceFor = 0.6
    const close = new Vector3(0.1, 0.05, work.front + 0.3)
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
      gaze.see(xray)
      const told: Array<GazeMoment['kind']> = []
      let facing = 0
      let faced = 0
      for (let frame = 0; frame < 30 / step; frame++) {
        gaze.update(step, close, true)
        told.push(...gaze.moments.map(({kind}) => kind))
        // How long it looks at them without a break at most.
        facing = gazeOf(visuals).dot(close.clone().sub(visuals.eye.position).normalize()) > 0.999 && gaze.power === 0 ? facing + step : 0
        faced = Math.max(faced, facing)
      }
      expect(told.filter(kind => kind === 'glance').length).toBeGreaterThan(3)
      expect(told.filter(kind => kind === 'dart').length).toBeGreaterThan(10)
      expect(faced).toBeGreaterThan(0)
      expect(faced).toBeLessThan(feel.glanceFor)
    } finally {
      visuals.dispose()
    }
  })
  test('waits, showing and telling nothing, until the work has hung for the feel’s delay, then finds its place and pops in', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const asked: Array<EyePlace> = []
      const gaze = new Gaze(visuals, {
        ...work,
        fits: place => {
          asked.push(place)
          return true
        },
      }, 7, 0.5, arrival)
      const told: Array<GazeMoment['kind']> = []
      const watch = (seconds: number) => {
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, viewer, true)
          told.push(...gaze.moments.map(({kind}) => kind))
        }
      }
      watch(feel.delay - 0.5 - 0.1)
      expect(told).toEqual([])
      expect(asked).toEqual([])
      expect(visuals.eye.scale.x).toBe(0)
      expect(visuals.surface.scale.x).toBe(0)
      expect(visuals.beam.uniforms.energy.value).toBe(0)
      expect(gaze.power).toBe(0)
      watch(0.2)
      expect(told).toEqual(['appear'])
      expect(asked.length).toBeGreaterThan(0)
      expect(visuals.surface.scale.x).toBeGreaterThan(0)
      // On a work that has hung that long already, it pops in at once.
      const prompt = new Gaze(new GazeVisuals, work, 7, feel.delay, arrival)
      prompt.update(step, viewer, true)
      expect(prompt.moments.map(({kind}) => kind)).toEqual(['appear'])
      prompt.visuals.dispose()
    } finally {
      visuals.dispose()
    }
  })
  test('pops in and skims its minimum after the delay also where the caption is written meanwhile', () => {
    feel.glanceEvery = 0
    feel.dwell = 100
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 8, 0, arrival)
      gaze.see(xray)
      // Written at once, the caption keeps nothing waiting but the eye.
      expect(runOut(gaze)).toBeCloseTo(feel.delay + feel.minimum, 1)
    } finally {
      visuals.dispose()
    }
  })
  test('skims as long as the feel’s minimum, however soon the caption is written, though never leaves before it popped in', () => {
    feel.glanceEvery = 0
    feel.dwell = 100
    const visuals = new GazeVisuals
    try {
      // Written right as the eye popped in, it skims on until its minimum is up, then is done and takes its own time to go.
      const gaze = new Gaze(visuals, work, 12, Infinity, arrival, arrival)
      gaze.see(xray)
      run(gaze, feel.minimum - 0.1, false)
      expect(gaze.done).toBe(false)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      expect(visuals.eye.scale.x).toBeCloseTo(eyeRadiusOf(Math.sqrt(work.width * work.height)), 3)
      run(gaze, 0.1 + step, false)
      expect(gaze.done).toBe(true)
      const after = feel.farewell + arrival.vanish + feel.plateDelay
      run(gaze, after - 0.05, false)
      expect(gaze.gone).toBe(false)
      run(gaze, 0.05 + step, false)
      expect(gaze.gone).toBe(true)
    } finally {
      visuals.dispose()
    }
    // Without a minimum, it is done as soon as it popped in.
    feel.minimum = 0
    const quick = new GazeVisuals
    try {
      const gaze = new Gaze(quick, work, 13, Infinity, arrival)
      gaze.see(xray)
      expect(runOut(gaze)).toBeCloseTo(arrival.appear, 1)
    } finally {
      quick.dispose()
    }
  })
  test('skims its minimum from when the work’s X-ray is there, popping in and waiting for it with the caption written', () => {
    feel.glanceEvery = 0
    feel.dwell = 100
    const visuals = new GazeVisuals
    try {
      // On a work hung long ago, it pops in at once and waits for the radiograph an AI paints, also as the caption is written.
      const gaze = new Gaze(visuals, work, 16, Infinity, arrival)
      gaze.update(step, viewer, false)
      expect(gaze.moments.map(({kind}) => kind)).toEqual(['appear'])
      run(gaze, 12 - step, false)
      expect(gaze.done).toBe(false)
      expect(gaze.power).toBe(0)
      gaze.see(xray, 'radiograph')
      run(gaze, 0.5, false)
      expect(gaze.power).toBe(1)
      expect(0.5 + runOut(gaze)).toBeCloseTo(feel.minimum, 1)
    } finally {
      visuals.dispose()
    }
    // There before the eye popped in, the X-ray leaves it its minimum from then on.
    const drawn = new GazeVisuals
    try {
      const gaze = new Gaze(drawn, work, 17, 0, arrival)
      run(gaze, 0.1, false)
      gaze.see(xray)
      expect(0.1 + runOut(gaze)).toBeCloseTo(feel.delay + feel.minimum, 1)
    } finally {
      drawn.dispose()
    }
  })
  test('leaves without having lit its beam where the work’s X-ray won’t come or the feel’s patience runs out with the caption written', () => {
    feel.glanceEvery = 0
    feel.dwell = 100
    for (const [missed, stays] of [[true, feel.minimum], [false, feel.xrayPatience]] as const) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 18, Infinity, arrival, arrival)
        run(gaze, 1, false)
        if (missed) {
          gaze.missXray()
        }
        expect(1 + runOut(gaze)).toBeCloseTo(stays, 1)
        // Coming only now, it neither lights the beam nor holds the eye.
        gaze.see(xray)
        let brightest = 0
        for (let frame = 0; frame < Math.round((feel.farewell + arrival.vanish + feel.plateDelay) / step) + 2; frame++) {
          gaze.update(step, viewer, false)
          brightest = Math.max(brightest, gaze.power)
        }
        expect(brightest).toBe(0)
        expect(gaze.gone).toBe(true)
      } finally {
        visuals.dispose()
      }
    }
    // While the caption is still being written, it stays, however long the X-ray takes.
    const patient = new GazeVisuals
    try {
      const gaze = new Gaze(patient, work, 19, Infinity, arrival)
      run(gaze, feel.xrayPatience + 5)
      expect(gaze.done).toBe(false)
      gaze.see(xray)
      run(gaze, 0.5)
      expect(gaze.power).toBe(1)
    } finally {
      patient.dispose()
    }
  })
  test('tells what it does as it does it, and how brightly its beam shines, for its sound to follow', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    const visuals = new GazeVisuals
    try {
      const departure = new Eyelid
      const gaze = new Gaze(visuals, work, 14, Infinity, arrival, departure)
      gaze.see(xray)
      // Before its time runs, it hasn’t popped in.
      gaze.update(0, viewer, true)
      expect(gaze.moments).toEqual([])
      expect(gaze.power).toBe(0)
      const told: Array<GazeMoment & {at: number}> = []
      let clock = 0
      let brightest = 0
      let done = 0
      const watch = (seconds: number, active: boolean) => {
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, viewer, active)
          clock += step
          told.push(...gaze.moments.map(moment => ({
            ...moment,
            at: clock,
          })))
          brightest = Math.max(brightest, gaze.power)
          done ||= gaze.done ? clock : 0
          // Its beam is lit at every dart and landing, which make no sound without it.
          if (gaze.moments.some(({kind}) => kind === 'dart' || kind === 'land')) {
            expect(gaze.power).toBeGreaterThan(0)
          }
          // The beam shines as brightly as the gaze tells, a little brighter while the eye rests on its spot.
          expect(visuals.beam.uniforms.energy.value).toBeCloseTo(gaze.power * feel.beam * (0.75 + 0.25 * gaze.settled))
        }
      }
      const written = feel.minimum + 2
      watch(written, true)
      // It lands first if it darts on as the caption is written.
      watch(feel.saccade + feel.saccadeSpan + feel.farewell + departure.vanish + feel.plateDelay + 3 * step, false)
      expect(gaze.gone).toBe(true)
      expect(done).toBeWithin(written, written + feel.saccade + feel.saccadeSpan + step)
      expect(brightest).toBeGreaterThan(0.99)
      expect(gaze.power).toBe(0)
      // It popped in once, as its time first ran, and once done, it looked at whoever watches a last time and began to vanish, once each, by its own arrival either way.
      expect(told[0]).toEqual({
        kind: 'appear',
        arrival,
        at: step,
      })
      expect(told.filter(moment => moment.kind === 'appear')).toHaveLength(1)
      const [left, ...others] = told.filter(moment => moment.kind === 'leave')
      expect(others).toEqual([])
      expect(left).toMatchObject({arrival: departure})
      expect(left.at).toBeCloseTo(done + feel.farewell, 1)
      expect(told.at(-1)).toBe(left)
      const farewell = told.findLast(moment => moment.kind === 'glance')
      expect(farewell?.at).toBeCloseTo(done, 1)
      // Darts and landings take turns, each dart as long as the feel makes one so far and each landing telling the dart it ends; done, it darts on no more.
      const skims = told.filter(moment => moment.kind === 'dart' || moment.kind === 'land')
      expect(skims.length).toBeGreaterThan(8)
      for (const [index, moment] of skims.entries()) {
        expect(moment.kind).toBe(index % 2 ? 'land' : 'dart')
        const before = skims.at(index - 1)
        if (moment.kind === 'land') {
          expect(before?.kind === 'dart' && before.distance).toBe(moment.distance)
          continue
        }
        if (moment.kind !== 'dart') {
          continue
        }
        expect(moment.distance).toBeGreaterThan(0)
        expect(moment.duration).toBeCloseTo(feel.saccade + feel.saccadeSpan * moment.distance)
        expect(moment.at).toBeLessThan(done)
      }
      // It lands on its spot before it glances at whoever watches and darts on no more until it looks back at the work.
      let glancing = false
      let flying = false
      for (const moment of told) {
        if (moment.kind === 'glance') {
          expect(flying).toBe(false)
          glancing = true
        } else if (moment.kind === 'return') {
          glancing = false
        } else if (moment.kind === 'dart' || moment.kind === 'land') {
          expect(glancing).toBe(false)
          flying = moment.kind === 'dart'
        }
      }
      // Every glance turns to whoever watches and back to the work, but for the last, after which it shrinks away.
      const glances = told.filter(moment => moment !== farewell && (moment.kind === 'glance' || moment.kind === 'return'))
      expect(glances.length).toBeGreaterThanOrEqual(2)
      for (const [index, moment] of glances.entries()) {
        expect(moment.kind).toBe(index % 2 ? 'return' : 'glance')
        if (moment.kind !== 'return') {
          continue
        }
        expect(moment.at - glances[index - 1].at).toBeCloseTo(feel.glanceFor - 0.18, 1)
      }
    } finally {
      visuals.dispose()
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
      const gaze = new Gaze(visuals, work, 7, Infinity, arrival)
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
      const gaze = new Gaze(visuals, work, 8, Infinity, arrival)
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
  test('glows a wireframe as brightly as the feel has its lines, and a radiograph as the feel has radiographs', () => {
    const visuals = new GazeVisuals
    try {
      const {spot} = visuals
      const gaze = new Gaze(visuals, work, 9, Infinity, arrival)
      gaze.see(maskOf(8, 10, () => 255))
      run(gaze, step)
      expect(spot.uniforms.lines.value).toBe(feel.lines)
      const shown = spot.material.colorNode
      gaze.see(maskOf(8, 10, () => 100), 'radiograph')
      feel.radiograph = 0.7
      run(gaze, step)
      expect(spot.uniforms.lines.value).toBe(0.7)
      // The same material, only another value of its uniform, which keeps its pipeline.
      expect(spot.material.colorNode).toBe(shown)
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
    // Each work rolls its own, over the work and past each of its edges, which its eye finds as it pops in.
    const homes = Array.from({length: 24}, (_, index) => {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, index + 1, Infinity, arrival)
        gaze.update(step, viewer, true)
        return (gaze as unknown as {place: EyePlace}).place.home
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
        }, seed, Infinity, arrival)
        gaze.see(maskOf(80, 100, (x, y) => (x + y) % 7 * 40))
        // Rising out of the work’s image behind it, it reaches the box as it is done popping in.
        run(gaze, arrival.appear)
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
    const gaze = new Gaze(visuals, work, 6, Infinity, arrival)
    gaze.see(maskOf(8, 10, () => 255))
    run(gaze, arrival.appear * 0.3)
    expect(visuals.eye.scale.x).toBeGreaterThan(0)
    expect(visuals.surface.visible).toBe(true)
    visuals.release()
    expect(visuals.eye.scale.x).toBe(0)
    expect(visuals.surface.visible).toBe(false)
    expect(visuals.surface.scale.x).toBe(0)
    expect(visuals.beam.uniforms.energy.value).toBe(0)
    expect(visuals.spot.uniforms.spot.value.w).toBe(0)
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
  test('sway the spot’s wireframe in its own pixels as far and as fast as the feel has it', () => {
    const visuals = new GazeVisuals
    try {
      const {spot} = visuals
      const gaze = new Gaze(visuals, work, 6, Infinity, arrival)
      gaze.see(maskOf(8, 10, () => 255))
      expect(spot.uniforms.pixels.value.toArray()).toEqual([8, 10])
      feel.sway = 5
      feel.swayRate = 1.5
      run(gaze, step)
      expect(spot.uniforms.sway.value).toBe(5)
      expect(spot.uniforms.swayRate.value).toBe(1.5)
      spot.show()
      expect(spot.uniforms.pixels.value.toArray()).toEqual([1, 1])
    } finally {
      visuals.dispose()
    }
  })
  test('the beam’s cone is capped where it meets the work', () => {
    const visuals = new GazeVisuals
    try {
      const {geometry} = visuals.beam
      // two rings of a vertex per side and the cap’s middle, two triangles to a side and one more in the cap
      const sides = (geometry.getAttribute('position').count - 1) / 2
      expect(geometry.index!.count).toBe(sides * 9)
      expect(visuals.beam.frustumCulled).toBe(false)
    } finally {
      visuals.dispose()
    }
  })
})
