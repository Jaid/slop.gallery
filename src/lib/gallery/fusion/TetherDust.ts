import type SnappedTether from './SnappedTether.ts'
import type {StrandUniforms} from './strand.ts'

import {lerp} from 'math'
import {attribute, cameraWorldMatrix, fract, mix, positionGeometry, sin, smoothstep, uniform, uv, varying, vec3, vec4} from 'three/tsl'
import {InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3} from 'three/webgpu'

import {carried} from '#src/inhalations/lib/carried.ts'

import {beside, unhidden} from './ribbonDepth.ts'
import {roll} from './roll.ts'
import {alongWith} from './roomBend.ts'
import {comesApart} from './snap.ts'
import {nodes} from './SnappedTether.ts'
import {bell, strandMaterial} from './strand.ts'

/** how many grains the strand crumbles into, and how many more its loose end sprays as it tears */
const crumbs = 2200
const sprayed = 160
const count = crumbs + sprayed
/** the share of its speed a grain keeps as it comes off, which the air then takes from it */
const kept = 0.22
/** the seconds a grain’s speed is taken over */
const moment = 1 / 240
/** how fast the spray flies off at most, in meters per second */
const burst = 3.6
const here = new Vector3
const next = new Vector3
const flight = new Vector3
/** when a grain comes off that hasn’t yet */
const never = 1e6

/** The dust a snapped tether’s limp half crumbles into: each grain comes off where the strand is as it dissolves there, drifts on with the air, twinkles and goes out, and a spray of sparks flies off where it tears. Where a grain comes off is only known by then, as the strand moves, so it is written down as it does, once. */
export default class TetherDust extends Mesh<InstancedBufferGeometry, ReturnType<typeof strandMaterial>> {
  /** seconds since the snap */
  readonly age = uniform(0)
  /** how brightly it glows, as a share */
  readonly gain = uniform(1)
  /** the grains in the order they come off */
  private readonly births: Array<{
    at: number
    index: number
    /** where on the strand, as a share of the way from the satellite to its loose end */
    share: number
  }> = []
  private readonly flights = new InstancedBufferAttribute(new Float32Array(count * 4), 4)
  private readonly places = new InstancedBufferAttribute(Float32Array.from({length: count * 4}, () => never), 4)
  /** the strand it comes off and how many grains have so far */
  private settled = 0
  private tether?: SnappedTether

  constructor(private readonly seed: number, {bend, disc, rim, ripple, swirl, to}: StrandUniforms) {
    const plane = new PlaneGeometry(1, 1)
    const geometry = new InstancedBufferGeometry
    geometry.setIndex(plane.index)
    geometry.setAttribute('position', plane.getAttribute('position'))
    geometry.setAttribute('uv', plane.getAttribute('uv'))
    geometry.instanceCount = count
    const material = strandMaterial('fusion-tether-dust')
    super(geometry, material)
    this.name = 'fusion-tether-dust'
    geometry.setAttribute('grainPlace', this.places)
    geometry.setAttribute('grainFlight', this.flights)
    const place = attribute<'vec4'>('grainPlace', 'vec4')
    const flown = attribute<'vec4'>('grainFlight', 'vec4')
    const dice = flown.w
    const [size, pace, tint] = [fract(dice.mul(37.7)), fract(dice.mul(91.3)), fract(dice.mul(173.9))]
    const since = this.age.sub(place.w)
    const life = pace.mul(pace).mul(0.4).add(0.24)
    const progress = since.div(life)
    const shown = since.greaterThan(0).toFloat().mul(progress.lessThan(1).toFloat())
    const age = since.max(0)
    // The air stops it at once and takes it along from there.
    const stopped = place.xyz.add(flown.xyz.mul(age.mul(-5).exp().oneMinus().div(5)))
    const drifting = carried(stopped, age.mul(0.16).mul(shown), this.age.mul(0.7)).add(vec3(0, age.mul(age).mul(tint.sub(0.35)).mul(0.22), 0))
    const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
    const upward = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
    const side = size.pow(3).mul(0.011).add(0.0075).mul(shown)
    material.positionNode = alongWith(drifting, to, bend, ripple).add(right.mul(positionGeometry.x).add(upward.mul(positionGeometry.y)).mul(side))
    const hot = varying(age.mul(-14).exp())
    const twinkle = sin(this.age.mul(tint.mul(40).add(45)).add(dice.mul(60))).mul(0.5).add(0.5).pow(2).mul(0.9).add(0.45)
    const lit = varying(smoothstep(1, 0.15, progress).mul(twinkle).mul(shown))
    const color = mix(mix(swirl, rim, tint.mul(0.5)).mul(2.3), vec3(3.4), hot.mul(0.7))
    const {outside, past} = beside(to, disc)
    material.colorNode = color.mul(bell(uv().sub(0.5).length().mul(2), 0.42)).mul(lit).mul(this.gain).mul(unhidden).mul(outside.max(past.oneMinus()))
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Shows it as it is `age` seconds after the snap, writing down every grain that has come off by then. */
  settle(tether: SnappedTether, age: number) {
    const {births, flights, places} = this
    this.age.value = age
    if (this.tether !== tether) {
      this.tether = tether
      this.settled = 0
      places.array.fill(never)
      const chance = (index: number, salt: number) => roll(index * 3 + this.seed, salt)
      births.length = 0
      for (let index = 0; index < count; index++) {
        /** along what shows of it */
        const along = index < crumbs ? chance(index, 1) : 1
        births.push({
          index,
          share: lerp(tether.root, 1, along),
          at: index < crumbs ? comesApart(along, chance(index, 2), tether.linger) : 0.012 * chance(index, 2),
        })
      }
      births.sort((a, b) => a.at - b.at)
    }
    const before = this.settled
    for (let birth = births.at(this.settled); birth && birth.at <= age; birth = births.at(this.settled)) {
      const {at, index, share} = birth
      const node = share * (nodes - 1)
      // None comes off inside what it holds.
      if (share < tether.buried(at)) {
        this.settled++
        continue
      }
      tether.at(node, at, here)
      tether.at(node, at + moment, next)
      flight.subVectors(next, here).multiplyScalar(kept / moment)
      const [up, turn, dice] = [roll(index, 21) * 2 - 1, roll(index, 22) * Math.PI * 2, roll(index, 23)]
      const flat = Math.sqrt(1 - up * up)
      const speed = index < crumbs ? 0.12 : burst * (0.25 + 0.75 * roll(index, 24))
      flight.x += Math.cos(turn) * flat * speed
      flight.y += up * speed
      flight.z += Math.sin(turn) * flat * speed
      places.setXYZW(index, here.x, here.y, here.z, at)
      flights.setXYZW(index, flight.x, flight.y, flight.z, dice)
      this.settled++
    }
    if (this.settled !== before) {
      places.needsUpdate = true
      flights.needsUpdate = true
    }
  }
}
