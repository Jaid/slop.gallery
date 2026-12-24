import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {Node} from 'three/webgpu'

import {atan, cos, cross, float, mix, positionGeometry, sin, smoothstep, step, uniform, uv, varying, vec2, vec3} from 'three/tsl'

import {ramp} from '#src/lib/gallery/fusion/ramp.ts'
import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, circle, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'

const springs = 8
const drops = 272
/** quads per strand of the braid */
const slices = 128
/** one eddy on the floor, its spray and two strands */
const count = 1 + drops + 2 * slices

/** Its age by the inhalation’s progress. Lift the jets to the rim before the ember closes, then swallow most of the spray on the snap and feed the smaller rebound. The rest always advances. */
export function springAge(progress: number, power: number) {
  if (!power || progress <= 0.04 || progress >= 1) {
    return progress
  }
  const [lift, pull, recoil] = [0.255, 0.37, 0.075]
  const cruise = 1 - lift - pull - recoil
  const drawn = 0.04 + cruise * (progress - 0.04) + 0.96 * (lift * ramp(0.04, 0.355, progress) + pull * ramp(0.355, 0.525, progress) + recoil * ramp(0.55, 0.755, progress))
  return progress + (drawn - progress) * Math.min(power, 1)
}

/** Two jets rise from each of eight eddies. They twist together, leave the floor one after the other and draw in the last drops of spray. */
export default class Wellspring extends Inhalation {
  private readonly depth = uniform(1.8)

  constructor() {
    super('wellspring', springs * count)
    const {age, depth, material, normal, right, rim, tangent, upward} = this
    const jet = this.seeds('well', index => {
      const i = Math.floor(index / count)
      return [(i + 0.21) * turn / springs, 0.79 + roll(i, 0) * 0.92, roll(i, 1) * 0.113, roll(i, 4)]
    })
    // The puddle, individual drops in launch order, then consecutive quads of each strand.
    const item = this.seeds('water', index => {
      const i = index % count
      if (!i) {
        return [-1, 0, 0, 0]
      }
      if (i <= drops) {
        return [0, (i - roll(index, 11)) / drops, roll(index, 12), roll(index, 13)]
      }
      const slice = i - drops - 1
      return [1, slice % slices + 0.5, Math.floor(slice / slices), 0]
    })
    const pool = step(item.x, -0.5)
    const sheet = step(0.5, item.x)
    const arm = mix(step(0.5, item.w), item.z, sheet)
    const start = jet.z.add(arm.mul(0.027))
    const release = jet.w.mul(0.04).add(0.571).sub(arm.mul(0.033))
    const flight = float(0.988).sub(release)
    const since = age.sub(start)
    const head = since.div(flight)
    const tail = age.sub(release).div(flight)
    // The ends are the first and last parcels in flight, not the floor and the ember.
    const slice = item.y.add(positionGeometry.y).div(slices)
    const along = slice.max(tail).min(head)
    const bead = age.sub(mix(start, release, item.y)).div(flight)
    const u = mix(bead, along, sheet).clamp(0, 1)
    const angle = jet.x
    // A circle on the floor, squeezed toward the wall and moved out into the room.
    const base = (point: Node<'vec2'>, height: Node<'float'>) => tangent.mul(point.x).add(normal.mul(point.y.mul(0.59).add(height.oneMinus().mul(0.17)))).add(vec3(0, height.oneMinus().mul(depth.negate()), 0))
    const path = (t: Node<'float'>) => {
      const h = t.pow(1.18)
      const sway = sin(t.mul(7).sub(age.mul(5)).add(angle))
      const spin = h.mul(-1.26).add(sway.mul(t).mul(0.19))
      const radius = h.pow2().oneMinus().mul(jet.y)
      const twist = t.mul(17.5).sub(age.mul(23)).add(angle).add(arm.mul(Math.PI))
      const coil = sin(t.mul(Math.PI)).max(0).sqrt().mul(0.07)
      const stream = circle(angle.add(spin), radius).add(circle(twist, coil).mul(vec2(1, 1.55)))
      return base(stream, h)
    }
    const center = path(u)
    // Both sides of a joint use the same tangent. Even the fast lateral sweeps keep their width.
    const direction = path(u.add(0.002).min(1)).sub(path(u.sub(0.002).max(0)))
    const eye = cross(right, upward)
    const side = cross(eye, direction)
    const across = side.div(side.length().max(0.00001))
    const forward = cross(across, eye)
    // Taper both width and light at the moving ends, even after the last water leaves the floor.
    const edge = smoothstep(0, 0.105, head.sub(u)).mul(smoothstep(0, 0.21, u.sub(tail)))
    const ends = edge.mul(smoothstep(0, 0.044, u)).mul(smoothstep(1, 0.926, u))
    const phase = u.mul(23).sub(age.mul(34)).add(angle)
    const flutter = sin(phase).mul(0.085).add(1)
    const span = flutter.mul(0.107).mul(u.mul(0.44).oneMinus()).mul(ends.sqrt())
    const lateral = positionGeometry.x.mul(span)
    const ribbon = center.add(across.mul(lateral))
    const froth = item.z.pow(3)
    const scatter = froth.mul(0.23).add(0.02)
    const spray = circle(item.w.mul(turn).add(u.mul(2)), scatter.mul(sin(u.mul(Math.PI)).mul(0.84).add(0.37)))
    const offset = tangent.mul(spray.x).add(normal.mul(spray.y))
    const lit = smoothstep(0, 0.09, u).mul(smoothstep(1, 0.9, u))
    const size = item.w.pow(3).mul(0.094).add(0.047).mul(u.mul(0.44).oneMinus()).mul(smoothstep(0, 0.12, lit))
    const quad = across.mul(positionGeometry.x).add(forward.mul(positionGeometry.y.mul(froth.mul(0.86).add(1))))
    const drop = center.add(offset).add(quad.mul(size))
    const source = base(circle(angle, jet.y), float(0))
    const water = source.add(tangent.mul(positionGeometry.x.mul(1.22))).add(normal.mul(positionGeometry.y.mul(1.22))).add(vec3(0, 0.016, 0))
    material.positionNode = mix(mix(drop, ribbon, sheet), water, pool)
    const point = uv().sub(0.5).mul(2)
    const r = point.length()
    const glint = cos(phase.add(item.w.mul(9))).mul(0.33).add(0.66)
    const flecks = rim.mul(bell(r, 0.128).mul(2.6).add(bell(r, 0.3).mul(0.51))).add(this.ink(100, 58, 0.83).mul(bell(r, 0.52).mul(0.25)))
    const sparkle = glint.mul(froth.mul(0.85).add(0.32))
    const sprayLight = flecks.mul(varying(lit.mul(sparkle)))
    // Interpolate meters, not UVs: otherwise a line zigzags over the two triangles of every tapering quad.
    const x = varying(lateral).mul(2).div(varying(span).max(0.00001))
    const t = varying(u)
    const v = x.add(sin(t.mul(24).sub(age.mul(38)).add(angle)).mul(0.073))
    const shine = cos(t.mul(16).sub(age.mul(25)).add(angle)).mul(0.26).add(0.74)
    const ink = this.ink(100, 55, 0.78)
    const core = mix(rim, ink, arm.mul(0.54))
    const line = core.mul(bell(v, 0.144).mul(1.86)).add(ink.mul(bell(v, 0.46).mul(0.46)))
    const strip = line.mul(shine).mul(varying(ends))
    // Once the last threads pull free, the ripples keep turning by themselves.
    const rings = smoothstep(-0.02, 0.12, since).mul(smoothstep(0.98, 0.8, age))
    const curl = atan(point.y, point.x).add(r.mul(8)).sub(since.mul(11)).add(angle)
    const spiral = bell(sin(curl), 0.22).mul(smoothstep(1, 0.39, r))
    const ring = bell(r.sub(0.61).add(sin(curl.mul(2)).mul(0.027)), 0.024)
    const spring = bell(r, 0.24).add(bell(r, 0.085).mul(1.16))
    const eddy = this.ink(100, 58, 0.7).mul(spring.add(spiral.mul(0.86))).add(rim.mul(ring.mul(0.46)))
    material.colorNode = mix(mix(sprayLight, strip, sheet), eddy.mul(varying(rings)), pool)
  }

  protected override pace(progress: number, power: number) {
    return springAge(progress, power)
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.depth.value = frame.center[1] - frame.floor
  }
}
