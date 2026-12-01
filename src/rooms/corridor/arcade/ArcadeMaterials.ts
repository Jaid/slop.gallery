import hsl from 'okhsl'
import {atan, color, float, hash, max, min, mix, mx_noise_float, positionWorld, texture, uv, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {corridorArcade as hall} from '#src/lib/gallery/corridor.ts'
import BrassMaterial from '#src/lib/materials/BrassMaterial.ts'
import {heightNormal, inside, line, visibleDetail} from '#src/lib/materials/filters.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import WalnutMaterial from '#src/lib/materials/WalnutMaterial.ts'

import makeGinkgoGlass from './ginkgoGlass.ts'

/** Glazed faience laid in running bond, with an ink-blue dado under the picture rail and pale celadon above. */
function glazedTile() {
  const material = new MeshStandardNodeMaterial({roughness: 0.27})
  material.name = 'Celadon faience'
  const y = positionWorld.y.sub(hall.floor)
  const row = y.div(0.134)
  const grid = vec2(positionWorld.z.div(0.27).add(row.floor().mod(2).mul(0.5)), row)
  const id = grid.floor()
  const tone = hash(id.x.add(300).add(id.y.mul(601)))
  const tile = mix(color(hsl.integer(193, 52, 33)), color(hsl.integer(184, 60, 42)), tone)
  const upper = mix(color(hsl.integer(145, 18, 68)), color(hsl.integer(142, 20, 72)), tone)
  const glaze = mix(tile, upper, y.step(1))
  const edge = vec2(0.5).sub(grid.fract().sub(0.5).abs()).mul(vec2(0.27, 0.134))
  const joint = min(edge.x, edge.y)
  const grout = inside(joint.sub(0.0016)).mul(visibleDetail(y.fwidth().max(positionWorld.z.fwidth()), 0.04))
  material.colorNode = mix(glaze, color(hsl.integer(85, 10, 50)), grout.mul(0.85))
  material.normalNode = heightNormal(joint.smoothstep(0, 0.009).mul(0.0012))
  material.roughnessNode = grout.mul(0.44).add(0.27)
  return material
}
/** Lime-colored vault webs with fine ocher pinstripes spreading like leaf veins from each capital. */
function vaultPlaster() {
  const material = new MeshStandardNodeMaterial({roughness: 0.64})
  material.name = 'Leaf vault'
  const angle = uv().x.mul(Math.PI / 2)
  const fromCenter = angle.sin()
  const spread = fromCenter.oneMinus().max(0.001)
  const fan = uv().y.sub(fromCenter).div(spread).clamp(0, 1)
  const fade = spread.smoothstep(0.045, 0.16).mul(fromCenter.smoothstep(0, 0.13))
  const fluting = fan.mul(4 * Math.PI).cos().mul(fade)
  const veins = line(fan.mul(4 * Math.PI).sin().mul(spread), 0.011).mul(fade)
  const plaster = mix(color(hsl.integer(90, 31, 83)), color(hsl.integer(151, 25, 65)), angle.sin().pow(1.7))
  const cloud = mx_noise_float(positionWorld.mul(3.2))
  material.colorNode = mix(plaster.mul(cloud.mul(0.046).add(fluting.mul(0.035)).add(1)), color(hsl.integer(81, 46, 57)), veins.mul(0.48))
  return material
}
/** Book-matched stone lozenges between two narrow string courses, with one eight-leaf pietra dura roundel at the crossing. All of it is flush with the slab. */
function inlaidStone() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.38,
    envMapIntensity: 0.4,
  })
  material.name = 'Ginkgo pavement'
  const p = positionWorld.xz.sub(vec2(hall.x, hall.bays[hall.middle].center))
  const x = p.x.abs()
  const diagonal = vec2(p.x.add(p.y), p.x.sub(p.y)).div(0.85)
  const id = diagonal.floor().add(200)
  const tone = hash(id.x.add(id.y.mul(461)))
  const field = mix(color(hsl.integer(76, 26, 68)), color(hsl.integer(92, 24, 82)), tone)
  const jade = color(hsl.integer(173, 36, 35))
  const honey = color(hsl.integer(74, 71, 66))
  const ink = color(hsl.integer(210, 24, 26))
  const chalk = color(hsl.integer(91, 28, 83))
  const joints = diagonal.add(0.5).fract().sub(0.5).abs()
  const grout = line(min(joints.x, joints.y), 0.0025)
  const corner = inside(max(joints.x, joints.y).sub(0.087))
  const inBorder = inside(float(1.36).sub(x))
  let stone = mix(field, jade, corner.mul(0.94))
  stone = mix(stone, mix(ink, jade, tone.mul(0.72)), inBorder)
  const fillet = max(line(x.sub(1.315), 0.009), line(x.sub(1.45), 0.018))
  stone = mix(stone, honey, fillet)
  stone = mix(stone, ink, grout.mul(0.57))
  const radius = p.length()
  const angle = atan(p.y, p.x)
  // Eight fans cut from alternating verde antico and honey stone. Their blades spread from a narrow foot, with a notch between the two lobes and thin brass ribs following the spread.
  const step = Math.PI / 4
  const sector = angle.div(step).add(8.5)
  const turn = sector.fract().sub(0.5).mul(step)
  const blade = vec2(turn.sin().mul(radius).mul(1.8), turn.cos().mul(radius).sub(0.25))
  const phi = atan(blade.x, blade.y)
  const spread = phi.abs()
  const radial = blade.length()
  const tip = float(0.62).sub(spread.mul(-17).exp().mul(0.11)).add(spread.mul(24).cos().mul(0.012))
  const outline = max(radial.sub(tip), spread.sub(radial.smoothstep(0, 0.54).mul(0.26).add(0.56)).mul(radial))
  const petals = inside(outline)
  const vein = line(phi.mul(12).sin().mul(radial), 0.007)
  let roundel = mix(ink, chalk, inside(radius.sub(1.026)))
  roundel = mix(roundel, mix(jade, honey, sector.floor().mod(2)), petals)
  roundel = mix(roundel, honey, max(line(outline, 0.006), max(line(radius.sub(1.063), 0.013), line(radius.sub(0.96), 0.009))))
  roundel = mix(roundel, chalk, vein.mul(petals).mul(0.68))
  roundel = mix(roundel, honey, inside(radius.sub(0.245)))
  stone = mix(stone, roundel, inside(radius.sub(1.09)))
  // Brass and green stone thresholds close the pavement off squarely against the boards of the elbows.
  const toEnd = float((hall.to - hall.from) / 2).sub(p.y.abs())
  stone = mix(stone, jade, inside(toEnd.sub(0.2)))
  stone = mix(stone, honey, max(line(toEnd.sub(0.165), 0.015), line(toEnd.sub(0.055), 0.008)))
  // The cut stones retain their own grain across both the colored insets and the pale ground.
  const veinField = mx_noise_float(p.mul(vec2(1.8, 3.2)).add(tone)).add(mx_noise_float(p.mul(19)).mul(0.13))
  const floss = veinField.abs().smoothstep(0.009, 0.056).oneMinus().mul(visibleDetail(p.fwidth().length(), 0.04))
  material.colorNode = stone.mul(mx_noise_float(p.mul(4.5)).mul(0.07).add(veinField.mul(0.09)).add(1)).add(floss.mul(0.032))
  const grit = mx_noise_float(p.mul(130)).mul(visibleDetail(p.fwidth().length(), 0.012))
  material.normalNode = heightNormal(grit.mul(0.00015).sub(grout.mul(0.0009)))
  material.roughnessNode = float(0.54).sub(x.smoothstep(0.25, 0.86).oneMinus().mul(0.06)).add(veinField.mul(0.08)).add(grout.mul(0.16)).sub(fillet.mul(0.1))
  return material
}

/** The glass is opalescent with a lamp behind it, not another window into the Lodge. It reads no scene textures and admits no sun. */
export default class ArcadeMaterials {
  readonly brass = lightIndoors(new BrassMaterial)
  readonly floor = lightIndoors(inlaidStone())
  readonly glass
  readonly iron = lightIndoors(new MeshStandardNodeMaterial({
    name: 'Patinated ribs',
    color: hsl.integer(162, 34, 32),
    metalness: 0.58,
    roughness: 0.36,
  }))
  readonly seat = lightIndoors(new WalnutMaterial)
  readonly tile = lightIndoors(glazedTile())
  readonly vault = lightIndoors(vaultPlaster())
  private readonly sheet

  constructor(anisotropy: number) {
    this.sheet = makeGinkgoGlass(anisotropy)
    this.glass = lightIndoors(new MeshPhysicalNodeMaterial({
      name: 'Ginkgo opalescent glass',
      specularIntensity: 0.32,
      envMapIntensity: 0.26,
    }))
    const pane = texture(this.sheet).rgb
    const ripple = mx_noise_float(positionWorld.zy.mul(vec2(7, 17)))
    const seed = mx_noise_float(positionWorld.zy.mul(48))
    const light = ripple.mul(0.18).add(seed.mul(0.07)).add(1)
    // The lead is much darker than even the deepest cut of glass. It is raised, dull and carries no light of its own.
    const lead = pane.g.smoothstep(0.045, 0.072).oneMinus()
    this.glass.roughnessNode = lead.mul(0.19).add(0.45)
    this.glass.colorNode = pane.mul(0.49)
    this.glass.emissiveNode = pane.mul(light).mul(lead.oneMinus()).mul(0.79)
    this.glass.normalNode = heightNormal(ripple.mul(0.0009).add(seed.mul(0.00026)).add(lead.mul(0.0018)))
  }

  dispose() {
    for (const resource of [this.sheet, this.glass, this.iron, this.brass, this.tile, this.vault, this.seat, this.floor]) {
      resource.dispose()
    }
  }
}
