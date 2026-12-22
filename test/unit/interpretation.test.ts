import type {EyePlace, GazeMoment} from '../../src/lib/gallery/interpretation/Gaze.ts'
import type {Color} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {afterEach, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import hsl from 'okhsl'
import {Box3, Quaternion, Vector3} from 'three/webgpu'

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
/** the arrival every gaze here pops in and vanishes by, whichever the seed of this run rolls */
const arrival = new Liquid
const step = 1 / 60
/** The box of a name plate 0.6 m wide, 0.14 m high and 2 cm deep, near the work’s wall, its middle `y` from the work’s: below it, as most hang, or above it, as for a low hang. */
const plateAt = (y = -0.95) => new Box3(new Vector3(-0.3, y - 0.07, -0.13), new Vector3(0.3, y + 0.07, -0.11))
const middleOf = (box: Box3) => box.getCenter(new Vector3)
/** seconds after it is done that the eye flies to the name plate, looks at whoever watches a last time and begins to shrink away, as the feel has it */
const finale = () => {
  const flies = feel.notice + feel.watch
  const stared = flies + feel.approach + feel.stare
  return {
    flies,
    stared,
    leaves: stared + feel.farewell,
  }
}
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
      expect(eye.scale.x).toBeCloseTo(Math.min(feel.eyeMax, Math.max(0.035, feel.eyeSize * Math.sqrt(0.8))), 3)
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
  test('has the eye vanish back into the work’s image the way its arrival has it, after it looked at whoever watches a last time', () => {
    feel.glanceEvery = 0
    for (const Arrival of Object.values(eyeArrivals)) {
      const own = new Arrival
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 3, Infinity, own)
        const radius = eyeRadiusOf(Math.sqrt(work.width * work.height))
        const {eye, surface} = visuals
        run(gaze, feel.minimum)
        run(gaze, finale().leaves - step, false)
        // Looking at whoever watches a last time, out at its place.
        expect(gazeOf(visuals).dot(viewer.clone().sub(eye.position).normalize())).toBeGreaterThan(0.99)
        expect(eye.position.z).toBeGreaterThan(work.front + radius)
        expect(surface.visible).toBe(false)
        // Swallowed, it stands behind the image, which moves on until it is gone.
        run(gaze, own.plunge + 0.1, false)
        expect(eye.scale.x).toBe(0)
        expect(eye.position.z).toBeLessThan(work.imageDepth)
        expect(surface.visible).toBe(true)
        expect(Math.abs(surface.position.x)).toBeLessThan(work.width / 2)
        expect(Math.abs(surface.position.y)).toBeLessThan(work.height / 2)
        expect(gaze.gone).toBe(false)
        run(gaze, own.vanish - own.plunge, false)
        expect(gaze.gone).toBe(true)
        expect(eye.scale.x).toBe(0)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('shows its spot dark as far as the beam lights it until it has the work’s X-ray, which fades in then', () => {
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 2, Infinity, arrival)
      run(gaze, arrival.appear + 0.2)
      const {spot} = visuals
      // Without an X-ray, the spot and those the eye moved on from show all the same, with nothing glowing in them.
      expect(gaze.power).toBeGreaterThan(0.9)
      expect(spot.uniforms.spot.value.w).toBe(gaze.power)
      expect(spot.trail.some(sample => sample.w > 0)).toBe(true)
      expect(spot.uniforms.reveal.value).toBe(0)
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
      run(gaze, arrival.appear + 0.1)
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
  test('glances only at whoever it perceives: within its perception, in front of the work and in sight', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    /** How often the eye glances at whoever watches at `watcher` in 10 s of skimming, seeing them as `sees` has it. */
    const glancesAt = (watcher: Vector3, sees?: () => boolean) => {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, {
          ...work,
          sees,
        }, 4, Infinity, arrival)
        let glances = 0
        for (let frame = 0; frame < 60 * 10; frame++) {
          gaze.update(step, watcher, true)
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
    expect(glancesAt(new Vector3(0, 0, 3), () => false)).toBe(0)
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
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
      const far = new Vector3(3, 0, feel.perception + 4)
      const middle = new Vector3(0, 0, work.imageDepth)
      run(gaze, arrival.appear)
      // Popped in, it looks at the work’s middle rather than at whoever stands far off.
      expect(gazeOf(visuals).dot(middle.clone().sub(visuals.eye.position).normalize())).toBeGreaterThan(0.999)
      for (let frame = 0; frame < 60 * 10 && !gaze.moments.some(({kind}) => kind === 'glance'); frame++) {
        gaze.update(step, viewer, true)
      }
      expect(gaze.moments.some(({kind}) => kind === 'glance')).toBe(true)
      run(gaze, 0.1)
      // whoever watches walks away while it glances at them
      for (let frame = 0; frame < 30; frame++) {
        gaze.update(step, far, true)
      }
      expect(gaze.power).toBeGreaterThan(0.5)
      expect(gazeOf(visuals).dot(far.clone().sub(visuals.eye.position).normalize())).toBeLessThan(0.9)
    } finally {
      visuals.dispose()
    }
  })
  test('once done, watches the name plate roll with its beam out, stares at it up close, looks at whoever watches and vanishes, unless the caption is written again meanwhile', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
      const plate = plateAt()
      const watch = (seconds: number, active: boolean) => {
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, viewer, active, plate)
        }
      }
      /** How straight the eye looks at the point. */
      const toward = (point: Vector3) => gazeOf(visuals).dot(point.clone().sub(visuals.eye.position).normalize())
      watch(feel.minimum, true)
      expect(gaze.done).toBe(false)
      // Done, it skims on a moment, until it notices, then turns to the name plate’s middle, its beam going out.
      watch(feel.notice / 2, false)
      expect(gaze.done).toBe(true)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      watch(feel.notice / 2 + 0.35, false)
      expect(visuals.beam.uniforms.energy.value).toBe(0)
      expect(toward(middleOf(plate))).toBeGreaterThan(0.999)
      // It follows the name plate as it rolls off its wall.
      plate.translate(new Vector3(0, 0, 0.3))
      watch(step, false)
      expect(toward(middleOf(plate))).toBeGreaterThan(0.999)
      // Written again, it turns back to the work rather than jumping there, and skims on.
      watch(step, true)
      expect(gaze.done).toBe(false)
      expect(toward(middleOf(plate))).toBeGreaterThan(0.95)
      watch(0.5, true)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      expect(gaze.done).toBe(false)
      // Done again, it looks at whoever watches once it has watched the name plate and stared at it up close, before it vanishes.
      watch(finale().stared + 0.3, false)
      expect(toward(viewer)).toBeGreaterThan(0.999)
      expect(gaze.gone).toBe(false)
      expect(visuals.eye.scale.x).toBeCloseTo(eyeRadiusOf(Math.sqrt(work.width * work.height)), 3)
      watch(feel.farewell - 0.3 + arrival.vanish + step, false)
      expect(gaze.gone).toBe(true)
      expect(visuals.eye.scale.x).toBeCloseTo(0)
    } finally {
      visuals.dispose()
    }
  })
  test('looks at the work’s middle a last time instead of at whoever watches where it perceives nobody', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
      const far = new Vector3(2, 0, feel.perception + 2)
      const plate = plateAt()
      for (let frame = 0; frame < Math.round((feel.minimum + finale().stared + 0.3) / step); frame++) {
        gaze.update(step, far, frame * step < feel.minimum, plate)
      }
      expect(gaze.done).toBe(true)
      expect(gaze.gone).toBe(false)
      const middle = new Vector3(0, 0, work.imageDepth)
      expect(gazeOf(visuals).dot(middle.sub(visuals.eye.position).normalize())).toBeGreaterThan(0.999)
    } finally {
      visuals.dispose()
    }
  })
  test('flies to the middle of the name plate once it has watched it roll, stares at it from up close just above it, holding steadier, and looks at whoever watches from there before it vanishes, telling its flight as moments of its own rather than as a dart', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
      const plate = plateAt()
      const middle = middleOf(plate)
      const size = Math.sqrt(work.width * work.height)
      const ball = eyeRadiusOf(size)
      /** how far the eye drifts about where it floats at most */
      const drift = feel.wander * size * Math.hypot(1, 0.7, 0.4)
      /** where the feel has it stare at the plate from: in front of its middle, its ball just clear of its top edge */
      const near = new Vector3(middle.x, plate.max.y + ball + feel.plateClearance, plate.max.z + feel.plateDistance)
      const told: Array<GazeMoment & {at: number}> = []
      let clock = 0
      /** Runs the gaze on until `seconds` on its clock. */
      const until = (seconds: number, active: boolean) => {
        while (clock < seconds - step / 2) {
          gaze.update(step, viewer, active, plate)
          clock += step
          told.push(...gaze.moments.map(moment => ({
            ...moment,
            at: clock,
          })))
        }
      }
      const toward = (point: Vector3) => gazeOf(visuals).dot(point.clone().sub(visuals.eye.position).normalize())
      until(feel.minimum, true)
      until(feel.minimum + step, false)
      expect(gaze.done).toBe(true)
      const done = clock
      const {flies, leaves, stared} = finale()
      until(done + flies - 0.1, false)
      // Still where it floats, watching the name plate from there.
      expect(visuals.eye.position.distanceTo(near)).toBeGreaterThan(drift + 0.1)
      expect(toward(middle)).toBeGreaterThan(0.999)
      const pupil = visuals.eye.uniforms.pupil.value
      until(done + flies + feel.approach, false)
      // Up close in front of the name plate’s middle, just above it, staring at it, holding steadier than it floated, its beam out and its pupil narrower.
      let farthest = 0
      let lowest = Infinity
      while (clock < done + flies + feel.approach + feel.stare - step / 2) {
        until(clock + step, false)
        farthest = Math.max(farthest, visuals.eye.position.distanceTo(near))
        lowest = Math.min(lowest, visuals.eye.position.y - ball)
        expect(toward(middle)).toBeGreaterThan(0.999)
      }
      expect(farthest).toBeLessThan(drift / 2)
      expect(lowest).toBeGreaterThan(plate.max.y)
      expect(visuals.beam.uniforms.energy.value).toBe(0)
      expect(visuals.eye.uniforms.pupil.value).toBeLessThan(pupil - 0.015)
      // It tells its flight as it sets off and as it gets there, no dart nor a landing, which would sound like one.
      const flight = told.filter(moment => moment.at > done + feel.notice + feel.watch - step && ['arrive', 'dart', 'fly', 'land'].includes(moment.kind))
      expect(flight.map(({kind}) => kind)).toEqual(['fly', 'arrive'])
      expect(flight[0].at - done).toBeCloseTo(flies, 1)
      expect(flight[1].at - flight[0].at).toBeCloseTo(feel.approach, 1)
      // Then it looks at whoever watches from up close and shrinks away there.
      until(done + stared + 0.3, false)
      expect(toward(viewer)).toBeGreaterThan(0.999)
      expect(visuals.eye.position.distanceTo(near)).toBeLessThan(drift / 2)
      expect(gaze.gone).toBe(false)
      until(done + leaves + arrival.vanish + step, false)
      expect(gaze.gone).toBe(true)
    } finally {
      visuals.dispose()
    }
  })
  test('flies back from the name plate as long as it took to fly there once the caption is written again', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
      const box = plateAt()
      const plate = middleOf(box)
      const watch = (seconds: number, active: boolean) => {
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, viewer, active, box)
        }
      }
      watch(feel.minimum, true)
      watch(finale().flies - 0.1, false)
      const afloat = visuals.eye.position.distanceTo(plate)
      watch(0.1 + feel.approach + 0.2, false)
      const near = visuals.eye.position.clone()
      expect(near.distanceTo(plate)).toBeLessThan(afloat - 0.3)
      watch(step, true)
      expect(gaze.done).toBe(false)
      // It sets off back rather than jumping there.
      expect(visuals.eye.position.distanceTo(near)).toBeLessThan(0.02)
      watch(feel.approach / 4, true)
      expect(visuals.eye.position.distanceTo(near)).toBeGreaterThan(0.02)
      expect(visuals.eye.position.distanceTo(plate)).toBeLessThan(afloat - 0.1)
      // Back where it floats, it skims on.
      watch(feel.approach * 0.75 + 0.2, true)
      expect(Math.abs(visuals.eye.position.distanceTo(plate) - afloat)).toBeLessThan(0.1)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
    } finally {
      visuals.dispose()
    }
  })
  test('stares at a name plate hung above the work from just below it, the shorter way from where it floats, as at one hung below the work from just above it', () => {
    feel.glanceEvery = 0
    const size = Math.sqrt(work.width * work.height)
    const ball = eyeRadiusOf(size)
    const drift = feel.wander * size * Math.hypot(1, 0.7, 0.4)
    for (const hung of [0.95, -0.95]) {
      const visuals = new GazeVisuals
      try {
        const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
        const plate = plateAt(hung)
        const {flies} = finale()
        for (let frame = 0; frame < Math.round((feel.minimum + flies + feel.approach + feel.stare / 2) / step); frame++) {
          gaze.update(step, viewer, frame * step < feel.minimum, plate)
        }
        /** where the feel has it stare from: in front of the plate’s middle, its ball just clear of the plate on the side it floats on */
        const near = new Vector3(0, hung > 0 ? plate.min.y - ball - feel.plateClearance : plate.max.y + ball + feel.plateClearance, plate.max.z + feel.plateDistance)
        expect(visuals.eye.position.distanceTo(near)).toBeLessThan(drift / 2)
      } finally {
        visuals.dispose()
      }
    }
  })
  test('stares at whoever it perceives up close instead of skimming, its beam out, and skims on once they step back', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    // a rough walk of 1.5 m from the work’s middle: 0.3 along the wall, 0.6 out of it and 3 × 0.2 up
    const close = new Vector3(0.3, 0.2, work.imageDepth + 0.6)
    expect(perceptualDistance(new Vector3(0, 0, work.imageDepth), close)).toBeLessThan(feel.closeRange)
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 4, Infinity, arrival)
      const told: Array<GazeMoment['kind']> = []
      let faced = 1
      let lit = 0
      /** Runs the gaze on for `seconds` with whoever watches at `at`, noting how straight it looked at them at least and how bright its beam was at most. */
      const watch = (seconds: number, at: Vector3, active = true) => {
        faced = 1
        lit = 0
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, at, active)
          told.push(...gaze.moments.map(({kind}) => kind))
          faced = Math.min(faced, gazeOf(visuals).dot(at.clone().sub(visuals.eye.position).normalize()))
          lit = Math.max(lit, visuals.beam.uniforms.energy.value)
        }
      }
      // Standing close as it pops in, they get looked past at the work’s middle, its beam lighting, and stared at only once it darted on from there and landed.
      const middle = new Vector3(0, 0, work.imageDepth)
      const drift = feel.drift
      feel.drift = 0
      watch(arrival.appear, close)
      feel.drift = drift
      expect(gazeOf(visuals).dot(middle.sub(visuals.eye.position).normalize())).toBeGreaterThan(0.9999)
      watch(5, close)
      expect(lit).toBeGreaterThan(0)
      const firstLanding = told.indexOf('land')
      const stareBegan = told.lastIndexOf('glance')
      expect(told.indexOf('dart')).toBeGreaterThan(0)
      expect(firstLanding).toBeGreaterThan(told.indexOf('dart'))
      expect(stareBegan).toBeGreaterThan(firstLanding)
      expect(told.slice(stareBegan)).not.toContain('dart')
      told.length = 0
      watch(1, close)
      expect(faced).toBeGreaterThan(0.999)
      expect(lit).toBe(0)
      expect(told).toEqual([])
      // Stepping back, it turns back to the work and skims on.
      told.length = 0
      watch(3, viewer)
      expect(told[0]).toBe('return')
      expect(told).toContain('dart')
      expect(lit).toBeGreaterThan(0)
      // Coming close again, it lands on its spot first, then stares.
      told.length = 0
      watch(1, close)
      const staring = told.lastIndexOf('glance')
      expect(staring).toBeGreaterThan(-1)
      expect(told.slice(staring)).not.toContain('dart')
      expect(told.slice(0, staring).findLast(kind => kind === 'dart' || kind === 'land') ?? 'land').toBe('land')
      watch(2, close)
      expect(faced).toBeGreaterThan(0.999)
      expect(told.slice(staring + 1)).not.toContain('glance')
    } finally {
      visuals.dispose()
    }
    // Whoever it doesn’t perceive, it doesn’t stare at, however close.
    const blind = new GazeVisuals
    try {
      const gaze = new Gaze(blind, {
        ...work,
        sees: () => false,
      }, 4, Infinity, arrival)
      let darts = 0
      for (let frame = 0; frame < 60 * 4; frame++) {
        gaze.update(step, close, true)
        darts += gaze.moments.filter(({kind}) => kind === 'dart').length
      }
      expect(darts).toBeGreaterThan(0)
    } finally {
      blind.dispose()
    }
  })
  test('lets its time run on while it stares at whoever stands close, and turns to the name plate as it notices the caption is written', () => {
    feel.glanceEvery = 0
    const close = new Vector3(-0.2, 0.1, work.imageDepth + 1)
    const plate = plateAt()
    const visuals = new GazeVisuals
    try {
      // Written at once, the caption keeps nothing waiting but the eye’s minimum, which runs as it stares, from once it looked on from the work’s middle.
      const gaze = new Gaze(visuals, work, 6, Infinity, arrival)
      const toward = (point: Vector3) => gazeOf(visuals).dot(point.clone().sub(visuals.eye.position).normalize())
      let frames = 0
      let staredFrom: number | undefined
      for (; frames < (feel.minimum + 1) / step; frames++) {
        gaze.update(step, close, false, plate)
        if (gaze.done) {
          break
        }
        if (toward(close) > 0.999) {
          staredFrom ??= frames * step
        } else {
          expect(staredFrom).toBeUndefined()
        }
      }
      expect(staredFrom).toBeGreaterThan(arrival.appear)
      expect(staredFrom).toBeLessThan(feel.minimum / 2)
      expect((frames + 1) * step).toBeCloseTo(feel.minimum, 1)
      for (let frame = 0; frame < Math.round((feel.notice - 0.05) / step); frame++) {
        gaze.update(step, close, false, plate)
      }
      expect(toward(close)).toBeGreaterThan(0.999)
      for (let frame = 0; frame < Math.round(0.5 / step); frame++) {
        gaze.update(step, close, false, plate)
      }
      expect(toward(middleOf(plate))).toBeGreaterThan(0.999)
    } finally {
      visuals.dispose()
    }
  })
  test('keeps looking where it looked without a name plate to watch', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 5, Infinity, arrival)
      run(gaze, feel.minimum)
      // Until it just landed, as it would land first if it were darting on as the caption is written.
      while (!gaze.moments.some(({kind}) => kind === 'land')) {
        gaze.update(step, viewer, true)
      }
      const before = gazeOf(visuals)
      run(gaze, feel.notice + 0.5, false)
      expect(visuals.beam.uniforms.energy.value).toBe(0)
      expect(gazeOf(visuals).dot(before)).toBeGreaterThan(0.99)
    } finally {
      visuals.dispose()
    }
  })
  test('starts as it notices the caption is written: its pupil opens wide and it swells a little for a moment', () => {
    feel.glanceEvery = 0
    // Resting on the work’s middle all along, so nothing but the start widens its pupil.
    feel.dwell = 100
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 15, Infinity, arrival)
      const radius = eyeRadiusOf(Math.sqrt(work.width * work.height))
      run(gaze, feel.minimum)
      run(gaze, feel.notice - step, false)
      const pupil = visuals.eye.uniforms.pupil.value
      expect(visuals.eye.scale.x).toBeCloseTo(radius, 6)
      run(gaze, 0.07 + step, false)
      expect(visuals.eye.uniforms.pupil.value).toBeGreaterThan(pupil + 0.05)
      expect(visuals.eye.scale.x).toBeGreaterThan(radius * 1.08)
      run(gaze, 1.2, false)
      expect(visuals.eye.scale.x).toBeCloseTo(radius, 3)
      // Told not to start, it doesn’t.
      feel.startle = 0
      const calm = new Gaze(visuals, work, 15, Infinity, arrival)
      run(calm, feel.minimum)
      run(calm, feel.notice + 0.07, false)
      expect(visuals.eye.scale.x).toBeCloseTo(radius, 6)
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
  test('pops in and skims its minimum after the delay also where the caption is written meanwhile, so the name plate rolls no sooner than both', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 8, 0, arrival)
      let done: number | undefined
      for (let frame = 0; frame < Math.round((feel.delay + feel.minimum + 1) / step) && done === undefined; frame++) {
        // Written at once, the caption keeps nothing waiting but the eye.
        gaze.update(step, viewer, false)
        if (gaze.done) {
          done = (frame + 1) * step
        }
      }
      expect(done).toBeCloseTo(feel.delay + feel.minimum, 1)
    } finally {
      visuals.dispose()
    }
  })
  test('skims as long as the feel’s minimum, however soon the caption is written', () => {
    feel.glanceEvery = 0
    const after = finale().leaves + arrival.vanish
    const visuals = new GazeVisuals
    try {
      // Written right as the eye popped in, it skims on until its minimum is up, then is done and takes its own time to go.
      const gaze = new Gaze(visuals, work, 12, Infinity, arrival)
      run(gaze, feel.minimum - 0.1, false)
      expect(gaze.done).toBe(false)
      expect(visuals.beam.uniforms.energy.value).toBeGreaterThan(0)
      expect(visuals.eye.scale.x).toBeCloseTo(eyeRadiusOf(Math.sqrt(work.width * work.height)), 3)
      run(gaze, 0.1 + step, false)
      expect(gaze.done).toBe(true)
      run(gaze, after - 0.05, false)
      expect(gaze.gone).toBe(false)
      run(gaze, 0.05 + step, false)
      expect(gaze.gone).toBe(true)
    } finally {
      visuals.dispose()
    }
    // Without a minimum, it is done as soon as the caption is written.
    feel.minimum = 0
    const quick = new GazeVisuals
    try {
      const gaze = new Gaze(quick, work, 13, Infinity, arrival)
      run(gaze, step, false)
      expect(gaze.done).toBe(true)
      run(gaze, after, false)
      expect(gaze.gone).toBe(true)
    } finally {
      quick.dispose()
    }
  })
  test('told to wait for the work’s X-ray, pops in only once it is there, showing it from the first', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      // On a work hung long ago, it waits for the radiograph an AI paints, showing and telling nothing meanwhile, also as the caption is written.
      const gaze = new Gaze(visuals, work, 16, Infinity, arrival)
      gaze.expectXray()
      for (let frame = 0; frame < Math.round(5 / step); frame++) {
        gaze.update(step, viewer, false)
        expect(gaze.moments).toEqual([])
      }
      expect(visuals.eye.scale.x).toBe(0)
      expect(gaze.done).toBe(false)
      gaze.see(maskOf(8, 10, () => 128), 'radiograph')
      gaze.update(step, viewer, false)
      expect(gaze.moments.map(({kind}) => kind)).toEqual(['appear'])
      // Its X-ray fades in as it pops in, by the time its beam lights.
      run(gaze, arrival.appear, false)
      expect(visuals.spot.uniforms.reveal.value).toBe(1)
      expect(visuals.spot.uniforms.spot.value.w).toBeGreaterThan(0)
      // It skims its minimum from when it popped in.
      run(gaze, feel.minimum - arrival.appear - step - 0.1, false)
      expect(gaze.done).toBe(false)
      run(gaze, 0.1 + step, false)
      expect(gaze.done).toBe(true)
    } finally {
      visuals.dispose()
    }
    // On a work just hung, a wireframe drawn a moment later keeps it waiting no longer than the delay.
    const drawn = new GazeVisuals
    try {
      const gaze = new Gaze(drawn, work, 17, 0, arrival)
      gaze.expectXray()
      run(gaze, 0.1, false)
      gaze.see(maskOf(8, 10, () => 255))
      let appeared: number | undefined
      for (let frame = 1; frame < Math.round(4 / step) && appeared === undefined; frame++) {
        gaze.update(step, viewer, false)
        if (gaze.moments.some(({kind}) => kind === 'appear')) {
          appeared = 0.1 + frame * step
        }
      }
      expect(appeared).toBeCloseTo(feel.delay, 1)
    } finally {
      drawn.dispose()
    }
  })
  test('waits for the work’s X-ray no longer once it won’t come or the feel’s patience since the gaze began runs out, showing it dark until it comes', () => {
    feel.glanceEvery = 0
    const visuals = new GazeVisuals
    try {
      // One that won’t come lets it pop in at once.
      const gaze = new Gaze(visuals, work, 18, Infinity, arrival)
      gaze.expectXray()
      run(gaze, 1, false)
      expect(visuals.eye.scale.x).toBe(0)
      gaze.missXray()
      gaze.update(step, viewer, false)
      expect(gaze.moments.map(({kind}) => kind)).toEqual(['appear'])
      run(gaze, feel.minimum, false)
      expect(gaze.done).toBe(true)
    } finally {
      visuals.dispose()
    }
    feel.xrayPatience = 5
    const patient = new GazeVisuals
    try {
      // Counted from when the gaze began, also on a work just hung.
      const gaze = new Gaze(patient, work, 19, 0, arrival)
      gaze.expectXray()
      let appeared: number | undefined
      for (let frame = 1; frame < Math.round(10 / step) && appeared === undefined; frame++) {
        gaze.update(step, viewer, false)
        if (gaze.moments.some(({kind}) => kind === 'appear')) {
          appeared = frame * step
        }
      }
      expect(appeared).toBeCloseTo(feel.xrayPatience, 1)
      // Its spot shows dark meanwhile, and the X-ray painted only now all the same, within its minimum, which runs from when it popped in.
      run(gaze, 1, false)
      expect(patient.spot.uniforms.spot.value.w).toBeGreaterThan(0)
      expect(patient.spot.uniforms.reveal.value).toBe(0)
      gaze.see(maskOf(8, 10, () => 128), 'radiograph')
      run(gaze, 0.5, false)
      expect(patient.spot.uniforms.reveal.value).toBe(1)
      run(gaze, feel.minimum - 1.6, false)
      expect(gaze.done).toBe(false)
      run(gaze, 0.2, false)
      expect(gaze.done).toBe(true)
    } finally {
      patient.dispose()
    }
  })
  test('tells what it does as it does it, and how brightly its beam shines, for its sound to follow', () => {
    feel.glanceEvery = 1
    feel.glanceFor = 0.6
    const visuals = new GazeVisuals
    try {
      const gaze = new Gaze(visuals, work, 14, Infinity, arrival)
      // Before its time runs, it hasn’t popped in.
      gaze.update(0, viewer, true)
      expect(gaze.moments).toEqual([])
      expect(gaze.power).toBe(0)
      const told: Array<GazeMoment & {at: number}> = []
      let clock = 0
      let brightest = 0
      const watch = (seconds: number, active: boolean) => {
        for (let frame = 0; frame < Math.round(seconds / step); frame++) {
          gaze.update(step, viewer, active)
          clock += step
          told.push(...gaze.moments.map(moment => ({
            ...moment,
            at: clock,
          })))
          brightest = Math.max(brightest, gaze.power)
          // The beam shines as brightly as the gaze tells, a little brighter while the eye rests on its spot.
          expect(visuals.beam.uniforms.energy.value).toBeCloseTo(gaze.power * feel.beam * (0.75 + 0.25 * gaze.settled))
        }
      }
      const written = feel.minimum + 2
      watch(written, true)
      watch(finale().leaves + arrival.vanish + step, false)
      expect(gaze.gone).toBe(true)
      expect(brightest).toBeGreaterThan(0.99)
      expect(gaze.power).toBe(0)
      // It popped in once, as its time first ran, and once done, it noticed the caption, looked at whoever watches a last time and began to shrink away, once each.
      expect(told[0]).toEqual({
        kind: 'appear',
        arrival,
        at: step,
      })
      expect(told.filter(moment => moment.kind === 'appear')).toHaveLength(1)
      for (const [kind, after] of [['notice', feel.notice], ['leave', finale().leaves]] as const) {
        const found = told.filter(moment => moment.kind === kind)
        expect(found).toHaveLength(1)
        expect(found[0].at).toBeCloseTo(written + after, 1)
      }
      const farewell = told.findLast(moment => moment.kind === 'glance')
      expect(farewell?.at).toBeCloseTo(written + finale().stared, 1)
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
        expect(moment.at).toBeLessThanOrEqual(written + step)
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
    expect(visuals.spot.uniforms.reveal.value).toBe(0)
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
      // 32 sides of two triangles each, and as many in the cap.
      expect(geometry.index!.count).toBe(32 * 9)
      expect(geometry.getAttribute('position').count).toBe(65)
      expect(visuals.beam.frustumCulled).toBe(false)
    } finally {
      visuals.dispose()
    }
  })
})
