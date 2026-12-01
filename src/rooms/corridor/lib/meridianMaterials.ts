import type {Node} from 'three/webgpu'

import {atan, color, float, hash, max, min, mix, mx_noise_float, mx_worley_noise_vec2, normalWorldGeometry, positionWorld, select, uv, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'

import {meridian, meridianGrid, meridianStations} from './meridian.ts'

type Float = Node<'float'>
const {floorY, north, south, x: center} = meridian
const {entryEnd, entryPitch, entryBays, regularPitch} = meridianGrid
const height = positionWorld.y.sub(floorY)
const along = positionWorld.z.sub(north)
const across = positionWorld.x.sub(center)
const bay = min(along.div(entryPitch), float(entryBays)).add(positionWorld.z.sub(entryEnd).max(0).div(regularPitch))
const stationZ = meridianStations.map(({bay: station}) => station.z)
const edge = (coordinate: Float) => coordinate.fract().sub(0.5).abs().oneMinus().sub(0.5)

/** Glazed aquamarine brick, an enamel zigzag frieze, and warm ivory tile above the spring line. */
export function meridianWallMaterial() {
  const material = lightIndoors(new MeshStandardNodeMaterial({envMapIntensity: 0.3}))
  const courses = height.div(0.18)
  const row = courses.floor()
  const brick = along.div(0.345).add(row.mod(2).mul(0.5)).toVar()
  const footprint = max(along.fwidth(), height.fwidth()).toVar()
  const joint = min(edge(brick).mul(0.345), edge(courses).mul(0.18)).toVar()
  const shoulder = joint.smoothstep(0.003, 0.016).toVar()
  const glazed = joint.sub(0.0025).div(footprint.max(0.001)).add(0.5).clamp(0, 1)
  const tileTone = hash(brick.floor().add(row.mul(193)).add(1024)).mul(0.32).add(0.84)
  const speckle = mx_noise_float(vec2(along, height).mul(41)).mul(visibleDetail(footprint, 0.024))
  const jade = mix(color('#134a4d'), color('#3a817d'), height.smoothstep(0, 1.94)).mul(tileTone.add(speckle.mul(0.105)))
  const ivory = color('#c9c4a8').mul(tileTone.mul(0.4).add(0.6))
  const socle = inside(height.sub(0.18))
  const header = inside(height.sub(2.34).negate())
  const tile = mix(mix(jade, color('#152f36'), socle), ivory, header)
  // Diamonds cut into the horizontal faience band, like an inlaid transit map.
  const ribbon = inside(height.sub(2.16).abs().sub(0.18))
  const diamond = edge(along.div(0.36)).mul(2).oneMinus().add(height.sub(2.16).abs().div(0.15))
  const tessera = inside(diamond.sub(0.86))
  const inlay = line(diamond.sub(0.98), 0.045)
  const fillet = line(height.sub(2.16).abs().sub(0.16), 0.009)
  const enamel = mix(color('#1e434b'), color('#739b92'), tessera)
  const frieze = mix(enamel, color('#c4a264'), inlay.max(fillet))
  const jointColor = mix(color('#253637'), color('#8c8a77'), header)
  material.colorNode = mix(mix(jointColor, tile, glazed), frieze, ribbon)
  material.roughnessNode = mix(mix(float(0.65), float(0.33).add(speckle.mul(0.035)), glazed), float(0.44), ribbon)
  material.normalNode = heightNormal(shoulder.mul(0.004).add(speckle.mul(0.0003)).mul(ribbon.oneMinus()).mul(visibleDetail(footprint, 0.15)))
  return material
}

/** Recessed ivory ceiling coffers bordered by blue enamel at each spring. */
export function meridianVaultMaterial() {
  const material = lightIndoors(new MeshStandardNodeMaterial({envMapIntensity: 0.16}))
  const theta = uv().x
  const array = theta.mul(9)
  const crossJoint = edge(array).mul(0.54)
  const lengthJoint = edge(bay).mul(regularPitch)
  const nearJoint = min(crossJoint, lengthJoint).toVar()
  const field = nearJoint.smoothstep(0.014, 0.031).toVar()
  const groove = inside(nearJoint.sub(0.009))
  const shoulder = theta.sub(0.5).abs()
  const border = inside(shoulder.sub(0.368).negate())
  const thread = line(shoulder.sub(0.37), 0.0035)
  const mottling = mx_noise_float(positionWorld.mul(5)).mul(0.075).add(1)
  const panel = mix(color('#c9bb9a'), color('#4b7073'), border)
  const coffer = mix(color('#7e7568'), panel.mul(mottling), field).mul(groove.mul(-0.2).add(1))
  // The tympana are solid plaster, not tiles running edge-on at the ends.
  const facing = normalWorldGeometry.z.abs().lessThan(0.5)
  material.colorNode = mix(color('#b6a78b'), mix(coffer, color('#b99458'), thread), select(facing, float(1), float(0)))
  material.roughnessNode = mix(float(0.67), float(0.43), border)
  material.normalNode = heightNormal(field.mul(0.005).mul(select(facing, float(1), float(0))))
  return material
}

/** The pale central carpet of honed terrazzo, with darker margins and brass transit marks. */
export function meridianFloorMaterial() {
  const material = lightIndoors(new MeshStandardNodeMaterial({envMapIntensity: 0.3}))
  const u = across.abs().toVar()
  const footprint = max(across.fwidth(), along.fwidth()).toVar()
  const field = inside(u.sub(1.09))
  const vein = mx_noise_float(vec2(across, along).mul(vec2(6.5, 5))).mul(0.19).add(1)
  const stone = mix(color('#253d41'), color('#666c65'), field).mul(vein)
  const cellScale = 67
  const chips = mx_worley_noise_vec2(vec2(across, along).mul(cellScale))
  const grit = insideBy(chips.x.sub(0.24).div(cellScale), footprint).mul(visibleDetail(footprint, 0.024))
  const fleck = mix(color('#302623'), color('#b7a787'), chips.y.smoothstep(0.5, 0.81))
  const joint = line(edge(bay).mul(regularPitch), 0.012).mul(field.oneMinus())
  const ticks = line(edge(bay.mul(8)).mul(regularPitch / 8), 0.012).mul(inside(u.sub(1.16).abs().sub(0.045)))
  const rails = line(u.sub(1.09), 0.013).max(line(u.sub(1.225), 0.006))
  // Crossbars at both elbows make the change from tile to boards read as a distinct saddle.
  const threshold = min(along, float(south).sub(positionWorld.z))
  const saddle = inside(threshold.sub(0.17))
  const crossbars = line(threshold.sub(0.08), 0.009).max(line(threshold.sub(0.17), 0.014))
  const brass = rails.max(ticks).mul(saddle.oneMinus()).max(crossbars)
  const floor = mix(mix(stone, fleck, grit.mul(0.7)), color('#17292e'), joint.max(saddle))
  // Use the nearest station’s coordinates for the local compass rose.
  const z = positionWorld.z
  const target = stationZ.slice(0, -1).reduceRight<Float>((nearest, at, i) => select(z.lessThan((at + stationZ[i + 1]) / 2), float(at), nearest), float(stationZ.at(-1)))
  const v = z.sub(target)
  const r = vec2(across, v).length()
  const angle = atan(v, across.add(0.00001)).toVar()
  const ray = angle.mul(4 / Math.PI).add(0.5).fract().sub(0.5)
  const cardinal = angle.mul(2).cos().abs().smoothstep(0.72, 0.99)
  const star = inside(r.sub(ray.abs().mul(2).oneMinus().pow(1.65).mul(cardinal.mul(0.17).add(0.45)).add(0.065)))
  const disc = inside(r.sub(0.8))
  const rings = line(r.sub(0.78), 0.012).max(line(r.sub(0.715), 0.006))
  const rose = mix(color('#243a40'), mix(color('#a8834d'), color('#d6c3a0'), inside(ray.negate())), star)
  material.colorNode = mix(mix(floor, rose, disc), color('#b4955d'), brass.max(rings))
  material.roughnessNode = mix(float(0.51).sub(grit.mul(0.07)), float(0.33), brass.max(rings))
  material.metalnessNode = brass.max(rings).mul(0.57)
  return material
}
