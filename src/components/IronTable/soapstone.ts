import type {Design} from './furnish.ts'

import {color, float, mix, vec2} from 'three/tsl'
import {Path, Shape} from 'three/webgpu'

import {line} from '#src/lib/materials/filters.ts'

import {satin} from './finish.ts'
import {noise} from './patina.ts'

/** A heavy pencil round, with just the lower edge knocked off. The bracket is cored through before casting. */
const soapstone: Design = {
  radius: 0.042,
  section: t => [[0.018, 0], [0.012, 0.0007], [0.006, 0.003], [0.002, 0.007], [0, 0.014], [0, t - 0.007], [0.001, t - 0.004], [0.005, t - 0.001], [0.009, t]],
  paint: 0x26_54_52,
  alloy: 0xCC_A4_60,
  trim: 0.005,
  reveal: 0.045,
  cheek() {
    const shape = new Shape
    shape.moveTo(0, 0)
    shape.lineTo(0.31, 0)
    shape.lineTo(0.31, -0.024)
    shape.bezierCurveTo(0.091, -0.042, 0.061, -0.14, 0.036, -0.25)
    shape.lineTo(0, -0.25)
    const hole = new Path
    hole.absarc(0.066, -0.06, 0.036, 0, Math.PI * 2, true)
    shape.holes.push(hole)
    return shape
  },
  finish({age, cut, drop, edge, grit, nick, pore, rubbed, scars, surfaceNormal}) {
    const mat = satin('Quarry • oiled soapstone', 0.22)
    // Folds in the bedding. Take both the broad bands and the broken threads of talc from the same swept field, not isolated isocontours on otherwise uniform stone.
    const drift = noise(cut.mul(vec2(0.84, 1.32)))
    const sweep = vec2(cut.x, cut.y.add(cut.x.mul(0.34))).add(drift.gb.mul(0.39)).add(age.gb.mul(0.052))
    const beds = noise(sweep.mul(vec2(1.17, 3.2)))
    const silk = noise(sweep.mul(vec2(3.2, 19)))
    const thread = silk.g.mul(0.23).add(silk.b.mul(0.16)).add(pore.g.mul(0.1))
    const fold = beds.r.mul(0.85).add(beds.g.mul(0.38)).add(thread.mul(0.31))
    const tendril = fold.abs().smoothstep(0.001, 0.033).oneMinus().mul(0.39)
    const wisp = fold.sub(0.056).abs().smoothstep(0, 0.07).oneMinus().mul(0.32)
    const bloom = fold.abs().smoothstep(0.01, 0.17).oneMinus().mul(0.16)
    const talc = tendril.add(wisp).add(bloom).mul(beds.b.add(drift.r).add(0.16).smoothstep(-0.25, 0.48))
    // A cross-cutting seam, split into ribbons by inclusions. Keep individual threads fine even across the stretches where the seam opens up.
    const seam = cut.y.sub(cut.x.mul(0.48)).add(drift.g.mul(0.52)).add(age.b.mul(0.064)).add(thread.mul(0.042))
    const fracture = seam.mul(2.83).sin().mul(1 / 2.83)
    const fork = fracture.add(beds.g.mul(0.18)).add(silk.b.mul(0.037))
    const opening = drift.g.add(age.b.mul(0.69)).add(0.38).clamp(0, 1)
    const stripe = line(fracture, 0.004).add(line(fork, 0.0025).mul(0.62)).add(line(fork.sub(0.019), 0.0016).mul(0.42))
    const seamEdge = fork.abs().smoothstep(0, opening.mul(0.067).add(0.002)).oneMinus()
    const streak = stripe.mul(0.44).add(seamEdge.mul(0.47)).mul(age.g.mul(1.48).add(silk.b).add(0.53).clamp(0, 1))
    const matrix = beds.g.add(drift.g.mul(0.78)).add(thread).add(pore.b.mul(0.28)).smoothstep(-0.68, 0.68)
    const slate = mix(color(0x34_41_43), color(0x59_6F_6D), matrix)
    const dust = grit.add(silk.b).add(pore.g).smoothstep(0.35, 0.89)
    const mineral = mix(color(0xD4_DE_D3), color(0xC5_A1_6C), beds.b.smoothstep(0.02, 0.45))
    const stone = mix(slate, mineral, talc.mul(0.68).add(dust.mul(0.13)).add(streak).min(1))
    // Oil darkens the most-used patches. A freshly honed cut or knock exposes the much paler, dry stone.
    const lip = edge.smoothstep(0.002, 0.047).oneMinus().mul(drop.smoothstep(0.005, 0.023).oneMinus())
    const polish = rubbed.mul(0.74).add(lip.mul(0.32))
    const oil = polish.mul(-0.32).sub(scars.g.mul(0.62)).sub(scars.b.mul(0.62)).add(pore.g.mul(0.52)).add(1.07).max(0.29)
    const cuts = scars.r.mul(0.56).add(nick.mul(0.36)).add(lip.mul(0.113)).min(1)
    mat.colorNode = mix(stone.mul(oil), color(0xD4_D2_BB), cuts)
    mat.roughnessNode = float(0.57).sub(polish.mul(0.32)).add(talc.mul(0.09)).add(pore.g.mul(0.16)).add(cuts.mul(0.24))
    mat.normalNode = surfaceNormal(beds.b.mul(0.00036).add(pore.g.mul(0.000095)).sub(talc.mul(0.00026)))
    return mat
  },
}

export default soapstone
