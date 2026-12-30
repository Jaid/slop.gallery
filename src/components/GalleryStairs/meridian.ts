import {attribute, color, float, max, mix, positionGeometry, vec3} from 'three/tsl'
import {MeshBasicMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {moonfallTheme as theme} from '#src/lib/gallery/moonfall/palette.ts'
import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'
import {metalFinishes} from '#src/lib/materials/metals.ts'
import {orbNoise} from '#src/orbs/lib/noise.ts'

import Batch, {diffusers, fitting, glow} from './Batch.ts'
import handrail from './handrail.ts'
import {aprons, bend, cross, fan, fixture, flanks, sides, soffit, span, steps, stringing, upper} from './layout.ts'

/** what the skirting stands out from the walls, for what bumps into it, see {@link meridian} */
export function skirting() {
  const batch = new Batch(new MeshBasicMaterial)
  for (const wall of flanks) {
    wall.molding(batch, [[0.19, -0.24], [0.19, 0.094], [0.207, 0.122], [0.207, 0.14], [0.183, 0.17], [0.105, 0.17]])
  }
  const {geometry, material} = batch.build()
  material.dispose()
  return geometry
}

/** Meridian – cut stone, brass and narrow opal lenses folded over the nosings. */
export default function meridian() {
  const stone = new Batch(basalt())
  const brass = fitting(metalFinishes.inlayBrass)
  const bronze = fitting(metalFinishes.armillaryBronze)
  const light = diffusers()
  for (const step of steps) {
    const {index, onTurn, width, rise, top} = step
    const fifth = index % 5 === 0
    const tint = fifth ? theme.ember : theme.planetGlow
    const power = (1 + top * 0.09) * (step.entry ? 1.65 : 1.15) * (fifth ? 1.9 : 1)
    if (!onTurn) {
      cross(stone, step, [[-step.run, 0, 0.22], [-step.run + 0.065, 0, 0.96], [-0.085, 0, 1.02], [-0.015, 0, glow(tint, 2.85)], [0, 0, 0.22]])
    }
    // The top and front both see the same convex piece of glass. It stops short of the skirting, in a pair of solid ferrules.
    const end = width / 2 - 0.315
    const lens = [[0, 0, 0.14], [0.016, 0, 1], [0.024, -0.008, 1.06], [0.026, -0.023, 0.6], [0.024, -0.038, 0.04]]
    light.patch([-end, end], lens, (u, [s, h, k]) => ({
      point: step.at(u, s, h),
      tone: glow(tint, power * k),
    }))
    for (const side of sides) {
      brass.patch([end, width / 2 - 0.12], lens, (u, [s, h]) => ({point: step.at(side * u, s, h)}), {flip: side < 0})
    }
    cross(bronze, step, [[0.024, -0.038], [0.024, -0.046], [0.017, -0.053], [0, -0.053]])
    cross(stone, step, [[0, -0.053, glow(tint, power * 5)], [0, -0.104, 0.83], [0, -rise + 0.02, 0.74], [0, -rise, glow(tint, power * 2.4)]])
  }
  aprons(stone)
  fan(stone, 12, [[0, 0.1], [0.11, 0.65], [0.16, 1], [0.82, 1], [0.9, 0.65], [1, 0.1]])
  dial(brass)
  soffit(stone, 0.42)
  for (const wall of flanks) {
    wall.molding(stone, [[0.19, -0.24, 0.4], [0.19, 0.094], [0.184, 0.113]])
    wall.molding(brass, [[0.184, 0.113], [0.207, 0.122], [0.207, 0.14], [0.199, 0.146]])
    wall.molding(stone, [[0.199, 0.146], [0.183, 0.17], [0.105, 0.17]])
    wall.molding(stone, [[0.105, -0.34], [0.2, -0.34], [0.268, -0.29], [0.29, -0.21], [0.29, -0.16]], true)
    wall.molding(brass, [[0.29, -0.16], [0.307, -0.15], [0.307, -0.126]], true)
    wall.molding(light, [[0.307, -0.126, glow(theme.floorLine, 0.12)], [0.34, -0.084, glow(theme.ledStrip, 0.65)]], true)
    wall.molding(stone, [[0.34, -0.084], [0.378, -0.048], [0.425, 0]], true)
  }
  handrail(brass, bronze, {
    width: 0.036,
    height: 0.034,
  })
  fixture(light, [[0, 0.16, glow(theme.stairs, 3)], [0.41, 0.12, glow(theme.wallLed, 1.5)]])
  fixture(brass, [[0.41, 0.12], [0.43, 0.145], [0.5, 0.145], [0.51, 0.13]])
  fixture(light, [[0.51, 0.13, glow(theme.stairs, 2)], [0.51, 0.06, glow(theme.stairs)]])
  fixture(bronze, [[0.51, 0.06], [0.6, 0.06], [0.62, 0.04], [0.62, 0]])
  return [stone, brass, bronze, light]
}

/** A fine-grained, blue-black basalt with clouds of feldspar, traversed in places by thin mineral deposits. Saw through the volume at the nose and the deposit follows the chamfer onto the riser. */
function basalt() {
  const material = new MeshStandardNodeMaterial({
    name: 'Honed basalt',
    envMapIntensity: 0.18,
    vertexColors: true,
  })
  // Sample the gallery’s shared baked Perlin tile along an oblique cut at several incommensurate scales. No two octaves ever line up along a tread.
  const p = positionGeometry
  const cut = p.add(p.yzx.mul(vec3(0.73, 0.57, 0.37)))
  const pixel = max(max(p.x.fwidth(), p.y.fwidth()), p.z.fwidth())
  const grain = orbNoise(cut.mul(164)).x.mul(visibleDetail(pixel, 0.005))
  const cloud = orbNoise(cut.mul(vec3(1.1, 2.8, 1.65))).z
  const mottle = orbNoise(cut.mul(11.6)).y.mul(visibleDetail(pixel, 0.04))
  const crystals = orbNoise(cut.mul(47.8)).w.mul(visibleDetail(pixel, 0.016))
  const faults = orbNoise(cut.mul(vec3(1.1, 0.94, 0.67))).x.add(mottle.mul(0.11)).add(crystals.mul(0.026))
  const spar = line(faults, 0.0048).add(faults.abs().smoothstep(0, 0.037).oneMinus().mul(0.55))
  const vein = spar.mul(cloud.smoothstep(-0.3, 0.23)).mul(visibleDetail(pixel, 0.015))
  const fleck = crystals.add(grain.mul(0.38)).smoothstep(0.49, 0.79)
  const matrix = mix(color(theme.slateBlueBlack).mul(0.55), color(theme.slateGreenish).mul(1.24), cloud.add(mottle.mul(0.48)).add(0.5).clamp())
  const polished = mix(matrix.mul(grain.mul(0.35).add(crystals.mul(0.47)).add(1)), color(theme.slateDust), vein.mul(0.22).add(fleck.mul(0.46)))
  material.colorNode = polished
  material.roughnessNode = float(0.59).add(mottle.mul(0.07)).add(grain.mul(0.15)).sub(vein.mul(0.09))
  material.normalNode = heightNormal(grain.mul(0.00009).add(crystals.mul(0.00034)))
  material.emissiveNode = polished.mul(attribute('color', 'vec3')).mul(p.y.smoothstep(-8, -1).mul(0.21).add(0.11))
  return material
}
/** Two tracks like those on the dial of a brass instrument, graduated in alternate long and short divisions. */
function dial(brass: Batch) {
  for (const side of sides) {
    stringing(brass, side, 0.282, 0.31)
    stringing(brass, side, 0.415, 0.433)
    const count = side > 0 ? 24 : 72
    for (let i = 1; i < count; i++) {
      const a = i * Math.PI / count
      const half = (side > 0 ? 0.0065 : 0.0032) * (i % 3 === 0 ? 1.4 : 1)
      brass.patch([0.322, i % 3 === 0 ? 0.402 : 0.363], [-1, -0.72, 0.72, 1], (d, tick) => {
        const angle = a + half * tick
        return {point: bend(angle, side > 0 ? 1 - d / span(angle) : d / span(angle), Math.abs(tick) === 1 ? -0.003 : 0.002)}
      }, {flip: side > 0})
    }
  }
  // Bar the end of the graduations at the foot of the upper flight. The return flight starts on an amber lens.
  const [x, y, z] = upper.end
  const end = upper.width / 2 - 0.278
  brass.patch([-end, end], [-0.032, -0.029, -0.005, -0.002], (u, s) => ({point: [x + s, y + (s === -0.032 || s === -0.002 ? 0 : 0.002), z + u]}))
}
