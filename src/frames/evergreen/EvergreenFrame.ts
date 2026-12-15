import type {Placement} from '../lib/frameGeometry.ts'
import type {TurnedPoint} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {array, color, float, mix, mx_noise_float, normalView, positionViewDirection, time, uv, vec3} from 'three/tsl'
import {BufferGeometry, DoubleSide, Float32BufferAttribute, MathUtils, MeshPhysicalNodeMaterial, Vector3} from 'three/webgpu'

import {stringA} from '#src/lib/materials/christmasBlink.ts'
import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {heightNormal} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, frameShapeAttribute, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {sheet, turned} from '../lib/ornaments.ts'

const binding = 0
const fir = 1
const glass = 2
const holly = 3
const satin = 4
const imageDepth = -0.054
const reach = 0.15
const center = 0.061
const axis = -0.043
const quarter = Math.PI / 2
const colors = [christmasColors.warm, christmasColors.red, christmasColors.blue, christmasColors.warm, christmasColors.green, christmasColors.red, christmasColors.amber]
// Only the stretcher is square. The foliage rolls right over its edges.
const back = FrameProfile.from([-0.004, imageDepth], binding)
  .line(-0.004, imageDepth + 0.004)
  .line(0.021, imageDepth + 0.004)
  .line(0.021, frameBack)
  .line(-0.004, frameBack)
const hash = (i: number, salt: number) => {
  const value = Math.sin(i * 127.1 + salt * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
/** A whole wreath’s worth of curved sprays in one mesh. Some lie nearly flat, some stand up out of the bundle and some curl round its sides toward the wall. */
function sprays(path: Binding, lights: ReturnType<Binding['lights']>, detail: number) {
  // In the standard mesh, reserve 1740 triangles for the bundle, holly and bow and 8 × 7 for each lamp. Larger meshes keep every spray in place.
  const capacity = Math.floor((frameTriangleBudget - 1740 - 56 * lights.length) / 2)
  const wanted = Math.ceil(path.half * 2 * 476)
  const count = Math.min(capacity, wanted)
  const growth = Math.min(2.4, wanted / count)
  const rows = detail === 1 ? 1 : 2
  const vertices = count * (rows + 1) * (detail + 1)
  const positions = new Float32BufferAttribute(vertices * 3, 3)
  const shapes = new Float32BufferAttribute(vertices * 4, 4)
  const coordinates = new Float32BufferAttribute(vertices * 2, 2)
  const indices: Array<number> = []
  const point = new Vector3
  const x = path.x + path.radius - center + reach
  const y = path.y + path.radius - center + reach
  for (let i = 0; i < count; i++) {
    const distance = (i + hash(i, 1)) / count * path.half * 2
    const length = (0.034 + hash(i, 2) * 0.068) * growth * (hash(i, 3) < 0.19 ? -1 : 1)
    const lean = ((i % 9 + hash(i, 4)) / 9 - 0.5) * 4.5
    const start = path.at(distance - length)
    const end = path.at(distance)
    const root = start.point.addScaledVector(start.out, Math.sin(lean) * (0.013 + 0.025 * hash(i, 5)))
    root.z += 0.024 * Math.cos(lean)
    const tip = end.point.addScaledVector(end.out, Math.sin(lean) * (0.061 + 0.028 * hash(i, 6)))
    tip.z += (0.055 + 0.014 * hash(i, 7)) * Math.cos(lean)
    const stem = tip.sub(root)
    const twist = lean * 0.75 + (hash(i, 8) - 0.5) * 1.4
    const side = end.out.multiplyScalar(Math.sin(twist)).setZ(Math.cos(twist)).cross(stem).normalize()
    const normal = stem.clone().cross(side).normalize()
    side.multiplyScalar((0.018 + hash(i, 9) * 0.015) * Math.sqrt(growth))
    // Let the nearest bulb wash this spray in its own color, falling away down the stem. No point lights or per-frame updates.
    point.copy(root).addScaledVector(stem, 0.6)
    let nearest = lights[0]
    let best = Infinity
    for (const light of lights) {
      const d = light.source.distanceToSquared(point)
      if (!(d < best)) {
        continue
      }
      nearest = light
      best = d
    }
    const {source, kind} = nearest
    // The integer part selects the lamp, the fraction gives this spray its own shade of green.
    const member = ornamentMember + kind + 0.01 + 0.98 * hash(i, 10)
    for (let row = 0; row <= rows; row++) {
      const v = 2 * row / rows - 1
      for (let column = 0; column <= detail; column++) {
        const u = column / detail
        const arch = 0.006 * Math.sin(u * Math.PI) + 0.004 * (1 - v * v)
        point.copy(root).addScaledVector(stem, u).addScaledVector(side, v).addScaledVector(normal, arch)
        const a = (i * (rows + 1) + row) * (detail + 1) + column
        // The knot and its loops press down the boughs beneath them.
        const bound = point.y > y - reach ? MathUtils.smoothstep(Math.abs(point.x), 0.087, 0.133) : 1
        const z = point.z > 0 ? point.z * (0.2 + 0.8 * bound) : point.z
        positions.setXYZ(a, MathUtils.clamp(point.x, -x, x), MathUtils.clamp(point.y, -y, y), Math.max(frameBack + 0.001, z))
        coordinates.setXY(a, u, v)
        shapes.setXYZW(a, member, source.x, source.y, source.z)
        if (column === detail || row === rows) {
          continue
        }
        const b = a + detail + 1
        indices.push(a, a + 1, b + 1, a, b + 1, b)
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', positions)
  geometry.setAttribute('uv', coordinates)
  geometry.setAttribute(frameShapeAttribute, shapes)
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const fronds = geometry.toNonIndexed()
  geometry.dispose()
  return fronds
}
/** A meridian of a berry or a glass bulb, from its foot to the pole facing the viewer. */
function globe(radius: number, height: number, z: number, start: number, steps: number) {
  return Array.from({length: steps + 1}, (_, i): TurnedPoint => {
    const angle = start + (quarter - start) * i / steps
    return i === steps ? [0, z + height] : [radius * Math.cos(angle), z + height * Math.sin(angle)]
  })
}
function sprigs(path: Binding, detail: number) {
  const leaves: Array<Placement> = []
  const berries: Array<Placement> = []
  const {corner} = path
  for (const d of [corner, path.half - corner, path.half + corner, -corner]) {
    const {point, out} = path.at(d)
    const angle = Math.atan2(out.y, out.x)
    for (const spread of [-1.23, 0.08, 1.36]) {
      leaves.push({
        position: [point.x, point.y, 0.025],
        angle: angle + spread,
        scale: spread === 0.08 ? 0.82 : 1,
      })
    }
    for (let i = 0; i < 3; i++) {
      const turn = angle + i * Math.PI * 2 / 3
      berries.push({position: [point.x + 0.012 * Math.cos(turn), point.y + 0.012 * Math.sin(turn), 0.031 + i * 0.002]})
    }
  }
  const n = 8 * detail
  const leaf = sheet(n, 2, (column, row) => {
    const t = column / n
    const arch = Math.sin(Math.PI * t)
    const spine = Math.abs(Math.sin(t * Math.PI * 4)) ** 4
    const across = (row - 1) * arch ** 0.64 * (0.013 + 0.01 * spine)
    return [t * 0.071, across, arch * 0.008 - Math.abs(across) * 0.34 - t * t * 0.013]
  })
  const berry = turned([[0.004, -0.014], ...globe(0.011, 0.011, 0, -0.18, 2 * detail)], 7 * detail, {kind: 1})
  return [place(leaf, leaves), place(berry, berries)]
}
/** Two loops of wired satin pinched at the knot, with the notched tails folding back over the fir. */
function bow(height: number, detail: number) {
  const y = height / 2 + center + 0.009
  const loops = [-1, 1].map(sign => sheet(14 * detail, 4 * detail, (column, row) => {
    const turn = column / (14 * detail) * Math.PI * 2
    const t = (1 - Math.cos(turn)) / 2
    const v = row / (2 * detail) - 1
    const fold = Math.sin(turn) * (0.015 + 0.017 * t)
    const pleat = (1 - t) * 0.005 * Math.cos(v * Math.PI * 2) + 0.005 * (1 - v * v)
    return [sign * (0.009 + 0.094 * t + v * 0.005 * t), y + 0.03 * t + v * (0.009 + 0.025 * Math.sqrt(t)) - fold * 0.4, 0.039 + fold - pleat]
  }, {
    wrap: true,
    asDrawn: true,
  }))
  const tails = [-1, 1].map(sign => sheet(6 * detail, 4 * detail, (column, row) => {
    const v = row / (2 * detail) - 1
    const t = column / (6 * detail)
    const length = t - t ** 4 * 0.19 * (1 - Math.abs(v))
    const curl = Math.sin(length * Math.PI * 1.7)
    const width = v * (0.012 + 0.009 * t)
    return [sign * (0.084 * length + width * 0.63), y - length * 0.063 + width * 0.77 - curl * 0.009, 0.032 + curl * 0.007 - width * Math.cos(t * Math.PI) * 0.45]
  }))
  const knot = turned([[0, -0.011], [0.014, -0.022], [0.018, -0.021], [0.021, 0], [0.018, 0.021], [0.014, 0.022], [0, 0.011]], 10 * detail, {ownUv: true})
  knot.rotateX(-quarter)
  knot.translate(0, y, 0.044)
  return [...loops, ...tails, knot]
}
/** Share both the glass color and the canvas’s handoff between a bulb and the sprays it lights. */
function lamp() {
  const surface = frameSurface()
  const index = surface.member.floor().sub(ornamentMember).max(0)
  const tint = array(colors.map(value => color(value))).element(index.mod(colors.length).toInt())
  const a = stringA(time)
  const lit = mix(a, a.oneMinus(), index.mod(2))
  return {
    surface,
    tint,
    lit,
  }
}

/** A Christmas garland that is itself the frame. */
export default class EvergreenFrame extends PortraitFrame {
  override readonly description = 'A thick garland of fir sweeps round the corners, bound with a gold satin bow and tucked with holly and red berries. Two strings of colored glass lights take turns with the lights in the painting, spilling color onto the needles.'
  override readonly front = 0.07
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = reach
  override readonly tint = hsl.integer(150, 70, 32)
  override readonly title = 'Evergreen garland'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const path = new Binding(width, height)
    const detail = frameDetail(budget, 3)
    const lights = path.lights()
    const lamps = Map.groupBy(lights, light => light.kind)
    const bulbs = lamps.entries().map(([kind, spots]) => {
      const bulb = turned([[0.006, -0.014], ...globe(0.012, 0.014, 0.026, -0.92, 3 * detail)], 8 * detail, {
        kind: kind + 0.5,
        cavity: (_, point) => point.z,
      })
      return place(bulb, spots)
    })
    return assembleFrame([
      ...sweepProfile(back, width / 2, height / 2),
      [binding, path.bundle(detail)],
      [fir, sprays(path, lights, detail)],
      ...bulbs.map(part => [glass, part] as const),
      ...sprigs(path, detail).map(part => [holly, part] as const),
      ...bow(height, detail).map(part => [satin, part] as const),
    ])
  }

  protected override createMaterials() {
    const core = new MeshPhysicalNodeMaterial({roughness: 0.96})
    core.colorNode = color(christmasColors.fir).mul(mx_noise_float(frameSurface().position.mul(155)).mul(0.66).add(0.94))
    return [core, new FirMaterial, new LampMaterial, new HollyMaterial, new SatinMaterial]
  }
}

/** Distances along the binding, clockwise from the bow. The boughs, holly and lights all follow the same four quarter circles. */
class Binding {
  readonly arc: number
  readonly half: number
  readonly radius: number
  readonly x: number
  readonly y: number

  constructor(width: number, height: number) {
    this.radius = center + Math.min(0.108, Math.min(width, height) * 0.26)
    this.x = width / 2 + center - this.radius
    this.y = height / 2 + center - this.radius
    this.arc = quarter * this.radius
    this.half = 2 * (this.x + this.y + this.arc)
  }

  get corner() {
    return this.x + this.arc / 2
  }

  at(distance: number) {
    const {arc, half, radius, x, y} = this
    const d = (distance + half * 2) % (half * 2)
    const s = Math.min(d, 2 * half - d)
    const t = Math.min(s, half - s)
    const angle = Math.min(quarter, Math.max(0, (t - x) / radius))
    const sx = d > half ? -1 : 1
    const sy = s > half / 2 ? -1 : 1
    const out = new Vector3(sx * Math.sin(angle), sy * Math.cos(angle), 0)
    const point = new Vector3(sx * Math.min(x, t), sy * (y - Math.max(0, t - x - arc)), axis)
    point.addScaledVector(out, radius)
    return {
      point,
      out,
    }
  }

  /** The shadowed heart of the bundle, with a round back as well as a round front. */
  bundle(detail: number) {
    const steps = 6 * detail
    const rings = 8 * detail
    const starts = [this.x, this.half - this.x - this.arc, this.half + this.x, 2 * this.half - this.x - this.arc]
    const sections = starts.flatMap(start => Array.from({length: steps + 1}, (_, i) => this.at(start + i * this.arc / steps)))
    return sheet(sections.length, rings, (column, row) => {
      const {point, out} = sections[column % sections.length]
      const angle = row * 2 * Math.PI / rings
      const offset = 0.053 * Math.sin(angle)
      return [point.x + out.x * offset, point.y + out.y * offset, axis + 0.044 * Math.cos(angle)]
    }, {
      wrap: true,
      asDrawn: true,
    })
  }

  /** Leave a gap under the bow and each bunch of berries. Reflect the run to give the strings equal counts even on a very narrow work. */
  lights() {
    const {corner} = this
    const ranges = [[0.096, corner - 0.032], [corner + 0.032, this.half - corner - 0.032], [this.half - corner + 0.032, this.half]]
    const pitch = Math.max(0.081, this.half / 22)
    const run = ranges.flatMap(([start, end]) => {
      const count = Math.max(0, Math.round((end - start) / pitch))
      return Array.from({length: count}, (_, i) => start + (i + 0.5) / count * (end - start))
    })
    return [...run, ...run.toReversed().map(d => -d)].map((s, i) => {
      const {point, out} = this.at(s)
      const side = i % 4 < 2 ? 1 : -1
      const tilt = 0.42 + hash(i, 2) * 0.47
      const angle = Math.atan2(out.x, -out.y) + (side < 0 ? Math.PI : 0) + hash(i, 4) * 1.8 - 0.9
      const foot = point.addScaledVector(out, side * (0.004 + hash(i, 8) * 0.016)).setZ(0.001)
      const direction = new Vector3(Math.sin(angle) * Math.sin(tilt), -Math.cos(angle) * Math.sin(tilt), Math.cos(tilt))
      return {
        position: foot.toArray(),
        angle,
        tilt,
        source: foot.addScaledVector(direction, 0.029),
        kind: i % (2 * colors.length),
      }
    })
  }
}
class FirMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      side: DoubleSide,
      roughness: 0.67,
      alphaTest: 0.5,
      alphaToCoverage: true,
    })
    const {surface, tint, lit} = lamp()
    const shade = surface.member.fract()
    const t = uv().x
    const bend = t.mul(Math.PI).sin().mul(shade.sub(0.5)).mul(0.22)
    const v = uv().y.sub(bend).abs()
    // The rows lean farther forward near the end of the twig. Stagger the two sides and vary each needle’s length.
    const along = t.sub(v.mul(t.mul(0.18).add(shade.mul(0.14)).add(0.15))).add(v.mul(v).mul(0.092))
    const rows = along.mul(shade.mul(5).add(18)).add(uv().y.mul(0.38)).add(shade)
    const blur = rows.fwidth().clamp(0.03, 1)
    const resolved = blur.smoothstep(0.98, 0.2)
    const seed = rows.floor().add(shade).mul(123.53).sin().mul(resolved).mul(0.5).add(0.5)
    const span = t.pow(3.2).oneMinus().mul(seed.mul(0.34).add(0.61))
    const tip = v.div(span.max(0.04)).clamp()
    const edge = rows.fract().sub(0.5).add(seed.sub(0.5).mul(tip).mul(0.44)).abs()
    const width = tip.pow(2.5).mul(-0.22).add(0.26)
    const needle = mix(float(0.69), edge.sub(width).div(blur).negate().add(0.5).clamp(), resolved)
    const stem = v.add(t.mul(0.027)).smoothstep(0.064, 0.025)
    const spray = span.sub(v).smoothstep(-0.05, 0.035).mul(along.smoothstep(0, 0.06))
    this.opacityNode = needle.mul(spray).max(stem)
    const base = mix(color(christmasColors.fir), color(christmasColors.firLight), shade.mul(0.64))
    const green = mix(base, color(hsl.integer(131, 56, 64)), tip.mul(tip).mul(0.64).add(t.mul(0.15)))
    const shadeNeedle = mix(float(0.8), seed.mul(0.48).add(0.85).sub(edge.mul(1.37)), resolved)
    const exposure = surface.position.z.smoothstep(-0.064, 0.017).mul(0.74).add(0.26)
    const frost = shade.smoothstep(0.72, 0.95).mul(tip.smoothstep(0.65, 0.95)).mul(0.44)
    this.colorNode = mix(green, color(christmasColors.snow), frost).mul(shadeNeedle).mul(exposure)
    const source = vec3(surface.reach, surface.cavity, surface.openingHalf)
    const glow = surface.position.sub(source).length().div(0.079).oneMinus().max(0).pow(2)
    this.emissiveNode = tint.mul(lit).mul(glow).mul(shadeNeedle).mul(1.82)
  }
}
class LampMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      roughness: 0.16,
      clearcoat: 0.96,
      clearcoatRoughness: 0.09,
    })
    const {surface, tint, lit} = lamp()
    // The local height, before the socket was tipped out of the bundle.
    const z = surface.cavity
    const bulb = z.smoothstep(0.0146, 0.0154)
    const heart = normalView.dot(positionViewDirection).clamp().pow(5)
    this.colorNode = mix(color(christmasColors.goldDeep), tint.mul(0.44), bulb)
    this.metalnessNode = bulb.oneMinus()
    this.normalNode = heightNormal(z.mul(2 * Math.PI / 0.004).sin().mul(0.00052).mul(bulb.oneMinus()))
    this.emissiveNode = tint.mul(heart.mul(4.5).add(2.4)).add(heart.pow(3).mul(1.34)).mul(lit).mul(bulb)
  }
}
class HollyMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      side: DoubleSide,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    })
    const berry = frameSurface().member.greaterThan(ornamentMember + 0.5)
    const v = uv().y.sub(0.5).abs().mul(2)
    const veins = uv().x.sub(v.mul(0.18)).mul(8 * Math.PI).sin().abs().smoothstep(0.97, 1).mul(0.16)
    const rib = v.smoothstep(0.06, 0.01)
    const leaf = mix(color(christmasColors.fir), color(hsl.integer(117, 56, 60)), rib.mul(0.8).add(veins).add(v.pow(4).mul(0.42)))
    this.colorNode = berry.select(color(christmasColors.red).mul(1.45), leaf)
    this.roughnessNode = berry.select(float(0.19), float(0.38))
  }
}
class SatinMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      side: DoubleSide,
      metalness: 0.58,
      roughness: 0.34,
      sheen: 0.7,
      sheenColor: christmasColors.warm,
    })
    const edge = uv().y.sub(0.5).abs().mul(2)
    const trim = edge.sub(0.8).abs().smoothstep(0.06, 0.02).max(edge.smoothstep(0.94, 0.99))
    const silk = mix(color(christmasColors.goldDeep), color(christmasColors.gold), normalView.z.abs().pow(2))
    this.colorNode = mix(silk, color(christmasColors.warm), trim)
    this.normalNode = heightNormal(trim.mul(0.0005).add(uv().y.mul(224).sin().mul(0.000035)))
  }
}
