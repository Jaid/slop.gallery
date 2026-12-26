import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {float, floor, fract, hash, mix, mod, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise} from './lib/patterns.ts'
import {bell, circle, turn} from './lib/ringNodes.ts'

/** how far apart the rows of stars are, in radii of the ring, and how far the sky turns, in radians per second */
const rowed = 0.034
const wheeling = 1.35

export default class StarTrailsRing extends PhasedRing {
  readonly description = 'A night sky exposed for hours, with the portal as its pole star. Hundreds of stars wheel round it and each draws its own fine arc, blue, white, amber and the fusion’s color. A few meteors cut across. At the end every arc runs in after its star, and the stars go out.'
  override readonly grains = [this.swarm(7, mote => {
    const {age, rim, roll, share} = mote
    const angle = share.mul(turn)
    const starts = roll(2).mul(0.6).add(0.12)
    const since = age.sub(starts)
    const heading = circle(angle.add(roll(3).sub(0.5).mul(1.6)).add(1.2), roll(4).mul(1.2).add(2.6))
    const lit = smoothstep(0, 0.05, since).mul(smoothstep(0.36, 0.1, since))
    return {
      at: around(angle, roll(5).mul(0.5).add(1.35), 0.05).add(vec3(heading.mul(since.max(0)), 0)),
      light: rim.mul(3.2).mul(lit),
      size: 0.013,
      streak: vec3(heading.mul(-0.2), 0),
    }
  })]
  override readonly hush = 0
  readonly id = 'star-trails'
  override readonly lifetime = 1.3
  override readonly pace = 0.7
  override readonly reach = 0.95
  readonly title = 'Star Trails'

  protected override draw({age, angle, front, r, rho, rim, swirl, t, wane}: Field) {
    const swept = age.mul(wheeling)
    /** the arcs run in after their stars */
    const lost = smoothstep(0.05, 0.92, wane)
    let light: V3 = vec3(0)
    for (const layer of [0, 1, 2]) {
      const row = r.div(rowed).add(layer / 3)
      const line = floor(row)
      const own = (salt: number, cell: F = float(0)) => hash(line.add(40).mul(37).add(cell.mul(911)).add(layer * 5003 + salt * 131))
      const count = floor(own(1).mul(2)).add(2)
      const placed = angle.div(turn).add(own(2)).add(1)
      const cell = floor(mod(placed.mul(count), count))
      const wide = float(turn).div(count)
      /** how far behind the place its star started from, and how far the star has come since */
      const local = fract(placed.mul(count)).mul(wide).sub(own(3, cell).mul(wide.sub(1.72).max(0)))
      const tail = swept.mul(lost)
      const off = fract(row).sub(own(4, cell).mul(0.5).add(0.25)).mul(rowed).mul(front)
      const arc = smoothstep(tail.sub(0.004), tail.add(0.012), local).mul(smoothstep(swept.add(0.004), swept.sub(0.004), local))
      const bright = own(5, cell).pow(2.2)
      const width = bright.mul(0.0035).add(0.0032)
      const kind = own(6, cell)
      const color = mix(mix(mix(vec3(0.5, 0.72, 1.5), rim.mul(1.15), step(0.3, kind)), swirl.mul(1.35), step(0.55, kind)), vec3(1.4, 0.86, 0.4), step(0.82, kind))
      const seeing = noise(vec3(local.mul(16), line, layer)).mul(0.35).add(0.9)
      const head = vec2(local.sub(swept).mul(rho), off).length()
      light = light.add(color.mul(bell(off, width).mul(arc).mul(seeing).mul(bright.mul(1.5).add(0.32)))).add(mix(color, vec3(1.6), 0.5).mul(bell(head, bright.mul(0.007).add(0.006)).mul(bright.mul(2.4).add(0.7))))
    }
    const dark = smoothstep(1, 1.03, rho).mul(smoothstep(1.5, 1.12, r)).mul(smoothstep(0, 0.1, t)).mul(smoothstep(1, 0.62, wane))
    const shown = smoothstep(1, 1.03, rho).mul(smoothstep(1.5, 1.24, r)).mul(smoothstep(0.98, 0.8, wane))
    return {
      cover: dark.mul(0.9),
      light: light.mul(shown).add(swirl.mul(0.02).add(vec3(0.004, 0.008, 0.02)).mul(dark)),
    }
  }
}
