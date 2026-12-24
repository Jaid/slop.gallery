import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {Node} from 'three/webgpu'

import {attribute, cross, float, fract, mix, positionGeometry, sin, smoothstep, uniform, uv, varying, vec3} from 'three/tsl'
import {InstancedBufferAttribute, Vector3} from 'three/webgpu'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import FineBeads from './aftermaths/FineBeads.ts'
import Inhalation from './base/Inhalation.ts'

/** A template in the wall’s coordinates, stretched to the actual floor and wall on placement. */
const below = 2 - 0.02
const behind = 1.45 - 0.035
let template: ReturnType<typeof channels> | undefined
/** Subdivide each channel, kicking its midpoint to one side. Tributaries meet their parent at precisely the moment the charge goes past. */
function channels() {
  const starts: Array<number> = []
  const ends: Array<number> = []
  const seeds: Array<number> = []
  for (let bolt = 0; bolt < 21; bolt++) {
    const floorStrike = bolt % 3 === 1
    let salt = 0
    const random = () => roll(bolt, ++salt)
    const crooked = () => new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
    const start = 0.03 + bolt * 0.029 + random() * 0.015
    const channel = (a: Vector3, b: Vector3, from: number, to: number, power: number, depth: number) => {
      if (!depth) {
        starts.push(a.x, a.y, a.z, from)
        ends.push(b.x, b.y, b.z, to)
        seeds.push(start, power, roll(seeds.length / 4, 2), Number(floorStrike))
        return
      }
      const length = a.distanceTo(b)
      const mid = a.clone().lerp(b, 0.5).addScaledVector(crooked(), length * 0.43)
      const when = (from + to) / 2
      channel(a, mid, from, when, power, depth - 1)
      channel(mid, b, when, to, power, depth - 1)
      if (depth >= 3 && random() < 0.63 && power > 0.4) {
        const fork = mid.clone().lerp(a, 0.56).addScaledVector(crooked(), length * 0.87)
        channel(fork, mid, from, when, power * 0.47, depth - 1)
      }
    }
    const angle = bolt * 2.4
    const x = floorStrike ? (random() - 0.5) * 3.8 : Math.cos(angle) * (1.65 + random() * 1.15)
    const y = floorStrike ? -below : Math.sin(angle) * 1.65
    const z = floorStrike ? random() * 1.5 - 0.75 : -behind
    channel(new Vector3(x, y, z), new Vector3, 0, 1, 1, 6)
  }
  return {
    starts: new Float32Array(starts),
    ends: new Float32Array(ends),
    seeds: new Float32Array(seeds),
  }
}

/** Bolts strike out of the wall and the floor one after another, a moving charge each and not a blinking whole bolt. As the ember swells, it draws on all of them at once. The last channels stay behind as strings of pearls, see {@link FineBeads}. Segments carry their place in the charge’s journey, and bend together wherever they share an end. */
export default class Stormcall extends Inhalation {
  private readonly depth = uniform(1)
  private readonly height = uniform(1)

  constructor() {
    template ??= channels()
    const {starts, ends, seeds} = template
    super('stormcall', seeds.length / 4)
    this.leave(new FineBeads)
    const {age, geometry, material, right, story, swell, tint, upward} = this
    const arc = (name: string, data: Float32Array) => {
      geometry.setAttribute(name, new InstancedBufferAttribute(data, 4))
      return attribute<'vec4'>(name, 'vec4')
    }
    const a = arc('arcFrom', starts)
    const b = arc('arcTo', ends)
    const seed = arc('arc', seeds)
    const shake = (point: Node<'vec3'>) => {
      const y = point.y.mul(mix(float(1), this.height, seed.w))
      const z = point.z.mul(mix(this.depth, float(1), seed.w))
      const p = this.tangent.mul(point.x).add(vec3(0, y, 0)).add(this.normal.mul(z))
      return p.add(sin(p.zxy.mul(46).add(p.yzx.mul(15)).add(age.mul(97))).mul(0.012))
    }
    const here = shake(a.xyz)
    const next = shake(b.xyz)
    const line = next.sub(here)
    const side = cross(cross(right, upward), line)
    const length = side.length().max(0.00001)
    const width = seed.y.mul(0.055).add(0.023)
    const end = positionGeometry.x.add(0.5)
    const along = side.div(length)
    const tangent = cross(along, cross(right, upward))
    // Round ends overlap, so the sharpest corners don’t break their channel.
    material.positionNode = mix(here, next, end).add(tangent.mul(positionGeometry.x.mul(width))).add(along.mul(positionGeometry.y.mul(width)))
    const span = varying(length.div(width))
    const x = uv().x.sub(0.5).mul(span.add(1))
    const beyond = x.abs().sub(span.mul(0.5)).max(0)
    const d = beyond.pow2().add(uv().y.sub(0.5).pow2()).sqrt()
    const place = mix(a.w, b.w, x.div(span).add(0.5).clamp(0, 1))
    const flicker = sin(age.mul(122).add(seed.z.mul(2))).mul(0.21).add(0.79)
    const strike = (charge: Node<'float'>) => {
      const passed = charge.sub(place)
      const wake = smoothstep(-0.19, 0, passed).mul(smoothstep(0.49, 0.03, passed))
      const pulse = bell(passed, 0.077)
      // A faint leader meets each incoming spark from the opposite end of the channel.
      const leader = smoothstep(-0.22, 0.12, charge.add(place.mul(0.38)).sub(0.38)).mul(smoothstep(0.19, -0.07, passed))
      return pulse.mul(3.2).add(wake.add(leader.mul(0.31)).mul(flicker))
    }
    // First each bolt on its own, then all of them within the ember’s swelling.
    const first = strike(story.sub(seed.x).div(0.24)).mul(smoothstep(0.4, 0, swell)).mul(0.7)
    const all = strike(swell.mul(2.1).sub(fract(seed.x.mul(37.7)).mul(0.5))).mul(smoothstep(0.7, 1, story)).mul(1.2)
    const energy = first.add(all).mul(seed.y.pow(1.16))
    const halo = mix(this.ink(100, 50, 0.28365), tint, place.pow(3))
    const spark = this.ink(60, 92, 0.821788).mul(bell(d, 0.044).mul(2.5))
    material.colorNode = spark.add(halo.mul(bell(d, 0.118).mul(1.15).add(bell(d, 0.25).mul(0.28)))).mul(energy)
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.height.value = (frame.center[1] - frame.floor - 0.02) / below
    this.depth.value = (frame.wall - 0.035) / behind
  }
}
