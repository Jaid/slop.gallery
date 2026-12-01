import type {FoodPiece} from './modeling.ts'

import {attribute, color, float, mix, mx_noise_float, positionLocal} from 'three/tsl'
import {MeshStandardNodeMaterial, Vector3} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

import {finish, leaf, mixFinish, point, ring, spindle, tau} from './modeling.ts'

/** A strand’s rolled section, bare gold along its crest and stained with tomato where it dips under the topping. */
export function noodleMaterial() {
  const material = new MeshStandardNodeMaterial({
    envMap: studioEnvironment,
    envMapIntensity: 0.62,
    roughness: 0.29,
  })
  const course = attribute<'vec2'>('noodleCourse', 'vec2')
  const roll = course.x.mul(tau).cos().mul(-0.5).add(0.5).max(0.0001).sqrt()
  const ridge = mix(float(0.64), roll, course.x.fwidth().smoothstep(0.15, 0.62).oneMinus())
  const wheat = mix(color(0xE2_9D_43), color(0xFF_DA_85), ridge)
  material.name = 'Twirled egg spaghetti'
  // Tomato clings to the strands around the meatballs, most thickly in the grooves. It never forms a smooth lid across the nest.
  const pulp = mx_noise_float(positionLocal.mul(110))
  const sauced = positionLocal.xz.length().add(pulp.mul(0.014)).smoothstep(0.038, 0.075).oneMinus().mul(positionLocal.y.smoothstep(0.032, 0.064))
  const tomato = mix(color(0xAA_38_1A), color(0xDB_69_25), pulp.mul(0.5).add(0.5))
  material.colorNode = mix(mix(wheat, color(0xD6_8A_3A), course.y), tomato, sauced.mul(float(1).sub(ridge.mul(0.43))))
  material.roughnessNode = mix(float(0.32), float(0.2), sauced)
  material.normalNode = heightNormal(ridge.mul(0.0019))
  return material
}

const courseAttribute = {
  name: 'noodleCourse',
  size: 2,
}
/** The meridian the windings wrap around, from crown to skirt. */
function nest(t: number, a: number) {
  const r = (0.032 + 0.066 * Math.sin(1.7 * t)) * (1 + 0.05 * Math.cos(2 * a + 4 * t) + 0.045 * Math.sin(3 * a - 5 * t))
  const y = 0.073 * (1 - t ** 1.28) + 0.005 * Math.sin(Math.PI * t) * Math.sin(2 * a + 3 * t)
  return new Vector3(r * Math.sin(a) - 0.006 * (1 - t), y, r * Math.cos(a))
}
/** Nine loose windings over the packed pasta, sometimes singly and sometimes two strands together. Their ends tuck back into the nest, except for one curling out on the plate. */
function winding(i: number, detail: number) {
  const steps = 21 * detail
  const lanes = i % 3 === 0 ? 1 : 2
  const width = 0.0032 * lanes
  const along = (t: number) => {
    const a = i * 2.4 + (0.72 + 0.12 * Math.sin(i * 3.8)) * tau * t
    const sag = 0.19 * Math.sin(1.3 * a + i) + 0.072 * Math.cos(2.4 * a - i * 2)
    const level = Math.min(1, Math.max(0, 0.09 + 0.09 * i + (0.5 - t) * (i % 3 === 1 ? -0.61 : 0.49) + sag))
    const tail = i === 8 ? Math.max(0, (t - 0.68) / 0.32) : 0
    const h = level + (1 - level) * tail
    const p = nest(h, a)
    const tilt = Math.max(0, Math.min(1, (p.y - 0.004) / 0.014)) * (0.15 + 1.15 * h)
    const tucked = (i === 8 ? Math.max(0, 1 - 4 * t) : 1 - Math.sin(Math.PI * t)) ** 3
    const out = 0.0026 + 0.0024 * Math.sin(2 * a + i) - 0.012 * tucked + 0.018 * tail
    p.x += out * Math.sin(a)
    p.z += out * Math.cos(a)
    p.y = Math.max(0.0031 + width * Math.sin(tilt), p.y + 0.0023 - 0.009 * tucked)
    return {
      a,
      tilt,
      p,
    }
  }
  const rows = Array.from({length: steps + 1}, (_, j) => {
    const t = j / steps
    const {a, p, tilt} = along(t)
    const tangent = along(Math.min(1, t + 0.001)).p.sub(along(Math.max(0, t - 0.001)).p).normalize()
    const normal = new Vector3(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a))
    const across = normal.cross(tangent).normalize()
    const outward = tangent.clone().cross(across)
    return ring(3 * detail, u => {
      const v = Math.sin(u)
      const pos = p.clone().addScaledVector(across, width * v).addScaledVector(outward, 0.0031 * Math.cos(u))
      const stain = Math.max(0, (0.083 - Math.hypot(pos.x, pos.z)) * 17) + 0.09 * (1 + Math.cos(a + 1.2 * v))
      return {
        position: pos.toArray(),
        values: [lanes * (1 + v) / 2, Math.min(1, stain)],
      }
    })
  })
  return latticeGeometry(rows, {
    extra: courseAttribute,
    start: {
      position: along(0).p.toArray(),
      values: [lanes / 2, 0.2],
    },
    end: {
      position: along(1).p.toArray(),
      values: [lanes / 2, 0.2],
    },
  })
}
const tomato = finish(0xD6_44_17, 0.23)
const sear = finish(0x7F_3B_1C, 0.69)
const roast = finish(0xC5_70_37, 0.58)

export default function spaghetti(detail: number): Array<FoodPiece> {
  // The packed interior shows between the free windings. Continue their rounded cross sections over its surface, in courses that climb at different angles.
  const bed = latticeGeometry(Array.from({length: 6 * detail + 1}, (_, i) => {
    const t = i / (6 * detail)
    return ring(20 * detail, a => ({
      position: nest(t, a).toArray(),
      values: [9 * t + 0.87 * Math.sin(2 * a - 6 * t) + 0.5 * Math.cos(3 * a + t), 0.24 + 0.16 * Math.cos(2 * a + 5 * t)],
    }))
  }), {
    extra: courseAttribute,
    start: {
      position: [-0.006, 0.074, 0],
      values: [0, 0.65],
    },
    end: {
      position: [0, 0.002, 0],
      values: [9, 0.4],
    },
  })
  const pasta = mergeParts([bed, ...Array.from({length: 9}, (_, i) => winding(i, detail))])
  const balls = [[-0.032, 0.083, 0.021, 0.026], [0.029, 0.077, 0.018, 0.026], [-0.002, 0.084, -0.035, 0.025]].map(([x, y, z, radius], i) => spindle(6 * detail, 10 * detail, (t, a) => {
    const belly = Math.sin(Math.PI * t)
    const crust = Math.sin(5 * a + 14 * t + i) * Math.cos(3 * a - 7 * t + i)
    const r = radius * belly * (1 + 0.1 * crust + 0.064 * Math.cos(3 * a + i))
    const glaze = Math.max(0, Math.min(1, t * 1.7 + 0.3 * crust - 0.39))
    return point(x + r * Math.sin(a), y + radius * (0.94 * Math.cos(Math.PI * t) + 0.06 * belly * crust), z + 0.97 * r * Math.cos(a), mixFinish(mixFinish(sear, roast, 0.5 + 0.5 * crust), tomato, glaze))
  }))
  const leaves = [0.33, -1.7].map((turn, i) => leaf(0.057 - i * 0.01, 0.016, 0.012, detail).rotateZ(0.28 + i * 0.22).rotateY(turn).translate(-0.015, 0.092, 0.004))
  return [{
    name: 'spaghetti-and-meatballs',
    parts: [{
      geometry: pasta,
      material: 'noodles',
    }, {geometry: mergeParts([...balls, ...leaves])}],
  }]
}
