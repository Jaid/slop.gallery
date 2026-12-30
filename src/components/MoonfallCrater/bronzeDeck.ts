import {color, float, mix, mx_noise_float, select, vec2, vec3} from 'three/tsl'

import {moonfallTheme as theme} from '#src/lib/gallery/moonfall/palette.ts'
import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {cellRandom, hexGrid} from '#src/lib/materials/floors/grout.ts'
import {stripe} from '#src/lib/materials/floors/layout.ts'
import {metalFinishes} from '#src/lib/materials/metals.ts'

import ImpactFloorMaterial from './ImpactFloorMaterial.ts'

const pitch = 1.03
const {armillaryBronze, bronze, inlayBrass} = metalFinishes

/** Heavy cast-bronze deck plates, satin ground in circles. Verdigris pools in the tooling and at the edges, except where the blast stripped the metal bare. */
export default function bronzeDeck() {
  return new ImpactFloorMaterial('Patinated bronze shield', 0.28, ({p, pixel, grain, radius}) => {
    const {edge, cell, local} = hexGrid(p, pitch)
    const q = local.mul(pitch)
    const roll = (i: number) => cellRandom(cell, i)
    const close = visibleDetail(pixel, 0.051)
    const fine = visibleDetail(pixel, 0.014)
    const g = grain(p.mul(1.07))
    const scale = grain(p.mul(0.41))
    const damp = mx_noise_float(p.mul(0.87)).add(scale.x.mul(0.49))
    const r = q.length()
    const turned = grain(vec2(r.mul(2.4), q.y.mul(0.08)).add(roll(2))).z
    // Every few castings a flush inspection cover. Its four pin holes accept a spanner from any quarter-turn.
    const hatch = roll(5).step(0.78).mul(visibleDetail(pixel, 0.19))
    const cover = insideBy(r.sub(0.139), pixel).mul(hatch)
    const boss = stripe(r.sub(0.121), 0.012, pixel).max(stripe(r.sub(0.093), 0.0025, pixel)).mul(hatch)
    const pin = vec2(q.x.abs().max(q.y.abs()).sub(0.073), q.x.abs().min(q.y.abs())).length()
    const key = stripe(r.sub(0.14), 0.005, pixel).max(stripe(pin, 0.009, pixel)).mul(hatch)
    // Six countersinks, each containing a turned brass screw. Fold only the placement, not the lighting or the angle of the slot.
    const toSide = q.y.abs().mul(0.5).sub(q.x.abs().mul(Math.sqrt(3) / 2))
    const side = select(toSide.greaterThan(0), vec2(0, 1), vec2(Math.sqrt(3) / 2, 0.5)).mul(q.sign())
    const center = select(q.x.abs().mul(0.5).greaterThan(q.y.abs().mul(Math.sqrt(3) / 2)), vec2(1, 0), vec2(0.5, Math.sqrt(3) / 2)).mul(q.sign())
    const bolt = q.sub(center.mul(pitch / Math.sqrt(3) - 0.058))
    const ring = bolt.length()
    const screw = insideBy(ring.sub(0.015), pixel).mul(close)
    const direction = roll(4).mul(Math.PI).add(center.x.mul(2)).add(center.y)
    const slot = stripe(bolt.dot(vec2(direction.cos(), direction.sin())), 0.0018, pixel).mul(screw)
    const socket = stripe(ring.sub(0.017), 0.003, pixel).mul(close)
    // Milled rim, a recessed channel around the center of the casting and a narrow bright fillet. The bevel has an analytic slope even at a grazing angle.
    const joint = stripe(edge, 0.0058, pixel).mul(visibleDetail(pixel, 0.16))
    const bevel = stripe(edge.sub(0.012), 0.0065, pixel.max(0.006)).mul(visibleDetail(pixel, 0.12))
    const groove = stripe(edge.sub(0.083), 0.0045, pixel).mul(close)
    const fillet = stripe(edge.sub(0.075), 0.003, pixel).mul(close)
    const recess = joint.max(socket).max(slot).max(groove.mul(0.83)).max(key)
    const lip = bevel.max(screw).max(fillet).max(boss)
    const slope = side.mul(bevel.mul(-0.31).add(stripe(edge.sub(0.089), 0.003, pixel).mul(close).mul(-0.17)))
      .sub(bolt.mul(screw).mul(17)).add(q.mul(r.smoothstep(0.18, 0.42)).mul(-0.06))
    const pits = g.z.add(g.w.mul(0.32)).smoothstep(0.64, 0.94)
    const heat = radius.add(damp.mul(0.6)).smoothstep(9.2, 10.96).oneMinus()
    const oxide = damp.mul(0.37).add(roll(1).mul(0.52)).add(g.r.mul(0.12)).add(g.y.mul(0.09)).add(pits.mul(0.35))
      .add(edge.smoothstep(0.018, 0.14).oneMinus().mul(0.24)).add(ring.smoothstep(0.02, 0.06).oneMinus().mul(0.13)).sub(heat.mul(0.51)).sub(cover.mul(0.41))
    const patina = oxide.smoothstep(0.15, 0.67)
    const verdigris = mix(color(theme.trim), color(theme.floorLine), oxide.smoothstep(0.41, 1.38).mul(0.5))
    const bright = color(bronze.color).rgb.mul(vec3(1.09, 0.75, 0.65))
    const brass = color(inlayBrass.color)
    const dark = color(armillaryBronze.color)
    const rubbed = oxide.smoothstep(-0.39, 0.45).oneMinus().mul(0.57).add(turned.mul(0.14)).add(heat.mul(0.19)).clamp()
    const alloy = mix(dark, bright, rubbed.mul(0.8).add(0.12))
    const cast = mix(alloy, verdigris, patina).mul(g.z.mul(0.19).add(g.w.mul(0.17)).add(scale.g.mul(0.23)).add(1))
    const dressed = mix(cast, brass, lip.mul(0.71).max(screw))
    const surface = mix(dressed, color(theme.slateGap), recess)
    const metal = patina.mul(-0.46).add(0.74).max(lip.mul(0.8)).mul(recess.oneMinus())
    const relief = scale.g.mul(0.00072).add(g.x.mul(0.00025)).add(turned.mul(0.00008).mul(fine)).sub(pits.mul(0.00019))
    return {
      chipping: 0.47,
      color: surface,
      height: relief.mul(close).mul(edge.smoothstep(0, 0.02)),
      slope,
      roughness: mix(float(0.78), float(0.43).sub(roll(6).mul(0.07)).sub(lip.mul(0.052)).add(g.x.mul(0.072)).add(turned.mul(0.12)), metal),
      metalness: metal,
      torn: brass.mul(0.74),
    }
  })
}
