import type {Placement} from '../lib/frameGeometry.ts'

import {clamp} from 'math'
import hsl from 'okhsl'
import {float, vec2} from 'three/tsl'
import {ExtrudeGeometry, LatheGeometry, Path, Shape, Vector2, Vector3} from 'three/webgpu'
import {walnut} from 'wood-materials/timbers.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {relief} from '../lib/ornaments.ts'

const imageDepth = -0.06
const gold = 0
const wood = 1
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.051)
  .arc(0.005, -0.051, 0.48, {steps: 5})
  .arc(0.023, -0.036, -0.23, {steps: 6})
  .line(0.025, -0.034)
  .line(0.052, -0.034)
  .line(0.054, -0.029)
  .arc(0.065, -0.029, 0.45, {steps: 6})
  .line(0.071, -0.032)
  .arc(0.063, -0.05, -0.2, {steps: 4})
  .line(0.063, frameBack, {material: wood})
  .line(-0.004, frameBack)
const sill = 0.054
const pinnacle = 0.148
const pierX = 0.119
const pierZ = -0.037
const capitalRadius = 0.029
const bayWidth = 0.12
/** A two-light gable sawn right through, including the little quatrefoil in its spandrel. Its foot beds into the top cornice; there is no board behind the lights. */
function gable(detail: number) {
  const shape = new Shape
  shape.moveTo(-0.058, 0)
  shape.lineTo(-0.058, 0.022)
  shape.quadraticCurveTo(-0.056, 0.051, -0.028, 0.067)
  shape.quadraticCurveTo(-0.008, 0.078, 0, 0.091)
  shape.quadraticCurveTo(0.008, 0.078, 0.028, 0.067)
  shape.quadraticCurveTo(0.056, 0.051, 0.058, 0.022)
  shape.lineTo(0.058, 0)
  shape.closePath()
  for (const x of [-0.0265, 0.0265]) {
    const light = new Path
    light.moveTo(x - 0.022, 0.004)
    light.lineTo(x + 0.022, 0.004)
    light.lineTo(x + 0.022, 0.022)
    light.quadraticCurveTo(x + 0.022, 0.039, x, 0.054)
    light.quadraticCurveTo(x - 0.022, 0.039, x - 0.022, 0.022)
    light.closePath()
    shape.holes.push(light)
  }
  const foil = new Path
  const steps = 20 * detail
  for (let step = 0; step < steps; step++) {
    const angle = step * Math.PI * 2 / steps
    const radius = 0.0118 * (0.76 + 0.24 * Math.cos(4 * angle))
    const x = radius * Math.cos(angle)
    const y = 0.062 + radius * Math.sin(angle)
    if (step === 0) {
      foil.moveTo(x, y)
    } else {
      foil.lineTo(x, y)
    }
  }
  foil.closePath()
  shape.holes.push(foil)
  const carving = new ExtrudeGeometry(shape, {
    depth: 0.011,
    bevelThickness: 0.0023,
    bevelSize: 0.0016,
    bevelSegments: detail,
    curveSegments: 4 * detail,
  })
  // Bow the gable about its mullion and bring the point forward. Carry its bevel normals through the bend: n′ ∝ (nx − nz ∂z/∂x, ny − nz ∂z/∂y, nz).
  const positions = carving.getAttribute('position')
  const normals = carving.getAttribute('normal')
  const n = new Vector3
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    positions.setZ(i, positions.getZ(i) - 2.1 * x * x + 1.55 * y * y)
    n.fromBufferAttribute(normals, i)
    n.set(n.x + n.z * 4.2 * x, n.y - n.z * 3.1 * y, n.z).normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
  }
  return ornament(carving)
}
/** One octagonal standard from its splayed plinth to the little spire above its capital. Hard tooling planes rather than the round shading of a lathe. */
function standard(halfHeight: number) {
  const b = -halfHeight
  const t = halfHeight
  const outline = [
    [0, b - pinnacle],
    [0.008, b - 0.137],
    [0.006, b - 0.131],
    [0.021, b - 0.111],
    [0.024, b - 0.102],
    [0.019, b - 0.094],
    [0.019, b - 0.084],
    [0.026, b - 0.078],
    [0.026, b - 0.07],
    [0.022, b - 0.067],
    [0.022, b - 0.045],
    [0.025, b - 0.042],
    [0.025, b - 0.038],
    [0.014, b - 0.025],
    [0.013, b + 0.006],
    [0.016, b + 0.009],
    [0.016, b + 0.013],
    [0.013, b + 0.016],
    [0.013, t + 0.001],
    [0.017, t + 0.005],
    [0.017, t + 0.009],
    [0.014, t + 0.012],
    [0.021, t + 0.033],
    [capitalRadius, t + 0.041],
    [capitalRadius, t + 0.05],
    [0.023, t + 0.053],
    [0.023, t + 0.065],
    [0.026, t + 0.069],
    [0.026, t + 0.074],
    [0.005, t + 0.127],
    [0.009, t + 0.132],
    [0, t + pinnacle],
  ]
  const lathe = new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), 8)
  const facets = lathe.toNonIndexed()
  lathe.dispose()
  facets.computeVertexNormals()
  return ornament(facets)
}

export default class LancetFrame extends PortraitFrame {
  override readonly description = 'A miniature Gothic retable in water-gilt walnut. Bracketed off the jambs, two octagonal shafts rise from pendant drops into spires. Between them stands a crown of pierced gables; daylight shows through the twin lancets and the quatrefoil above each pair. The same flower is punched blind along the sill.'
  override readonly front = pierZ + capitalRadius
  override readonly imageDepth = imageDepth
  override readonly reach = pinnacle
  override readonly tint = hsl.integer(79, 68, 64)
  override readonly title = 'Lancet retable'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    // Always an odd number of bays between the standards, with the high one in the middle. On unusually long cornices leave more space between gables rather than flattening the arches or adding triangles without bound.
    const span = width + 2 * (pierX - capitalRadius)
    const pairs = clamp(Math.round((span / bayWidth - 1) / 2), 0, 6)
    const pitch = span / (2 * pairs + 1)
    const bays = Array.from({length: 2 * pairs + 1}, (_, i): Placement => ({
      position: [(i - pairs) * pitch, height / 2 + sill, -0.045],
      scale: [Math.min(1.3, pitch / bayWidth), (i - pairs) % 2 === 0 ? 1 : 0.82, 1],
    }))
    // Brackets spring from the jambs to catch the capitals and feet. The wall shows through between the shafts and the jambs.
    const bracket = relief([[0.052, -0.054], [0.067, -0.054], [0.076, -0.024], [0.091, 0], [0.113, 0.021], [0.135, 0.03], [0.135, 0.054], [0.052, 0.054]], 0.018, {bevel: 0.0018})
    const brackets = [-1, 1].flatMap(x => [-1, 1].map((y): Placement => ({
      position: [x * width / 2, y * height / 2, -0.059],
      scale: [x, y, 1],
    })))
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      [gold, place(bracket, brackets)],
      [gold, place(gable(frameDetail(budget)), bays)],
      [gold, place(standard(height / 2), [-1, 1].map(side => ({position: [side * (width / 2 + pierX), 0, pierZ]})))],
    ])
  }

  protected override createMaterials() {
    const depth = 0.0018
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.64,
      roughness: {
        burnished: 0.21,
        matte: 0.37,
      },
      relief: {
        depth,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            const rail = band(surface, 0.025, 0.052)
            const x = repeatPhase(surface, 0.039, 0.0385).sub(0.5).abs().mul(2.9)
            const y = rail.t.mul(2).sub(1).abs()
            const foil = vec2(x.max(y).sub(0.39), x.min(y)).length().sub(0.37)
            const rim = foil.abs().smoothstep(0.14, 0.02)
            const cut = foil.smoothstep(0.04, -0.09)
            return legible(surface, float(0.5).add(rim.sub(cut).mul(rail.inside).mul(0.46)), 0.006, footprint).mul(depth)
          },
          others: () => float(depth / 2),
        }),
      },
    }), new FrameWoodMaterial({timber: walnut})]
  }
}
