import hsl from 'okhsl'
import {float, vec2} from 'three/tsl'
import {ExtrudeGeometry, LatheGeometry, Path, Shape, Vector2, Vector3} from 'three/webgpu'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import FrameWoodMaterial, {walnut} from '../lib/materials/FrameWoodMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'

const imageDepth = -0.06
const wood = 1
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.05)
  .arc(0.003, -0.05, 0.4)
  .ogee(0.012, -0.032, {steps: 6})
  .arc(0.018, -0.032, 0.45)
  .line(0.02, -0.043)
  .line(0.047, -0.043)
  .line(0.05, -0.033)
  .arc(0.058, -0.033, 0.45)
  .line(0.064, -0.037)
  .line(0.064, frameBack, {material: wood})
  .line(-0.004, frameBack)
/** An ogee gable with twin cusped lancets cut out of its foot and a quatrefoil pierced right through the spandrel. All of the lights show the wall behind the crest. */
function gable(detail: number) {
  const shape = new Shape
  shape.moveTo(-0.056, 0)
  shape.lineTo(-0.056, 0.015)
  shape.bezierCurveTo(-0.056, 0.055, -0.017, 0.048, 0, 0.088)
  shape.bezierCurveTo(0.017, 0.048, 0.056, 0.055, 0.056, 0.015)
  shape.lineTo(0.056, 0)
  for (const x of [0.026, -0.026]) {
    shape.lineTo(x + 0.021, 0)
    shape.lineTo(x + 0.021, 0.018)
    shape.quadraticCurveTo(x + 0.021, 0.028, x + 0.012, 0.03)
    shape.quadraticCurveTo(x + 0.014, 0.035, x + 0.013, 0.036)
    shape.quadraticCurveTo(x + 0.01, 0.041, x, 0.046)
    shape.quadraticCurveTo(x - 0.01, 0.041, x - 0.013, 0.036)
    shape.quadraticCurveTo(x - 0.014, 0.035, x - 0.012, 0.03)
    shape.quadraticCurveTo(x - 0.021, 0.028, x - 0.021, 0.018)
    shape.lineTo(x - 0.021, 0)
  }
  shape.closePath()
  const eye = new Path
  for (let i = 0; i < 24 * detail; i++) {
    const a = 2 * Math.PI * i / (24 * detail)
    const r = 0.009 + Math.cos(a * 4) * 0.0028
    const x = Math.cos(a) * r
    const y = 0.053 + Math.sin(a) * r
    if (i === 0) {
      eye.moveTo(x, y)
    } else {
      eye.lineTo(x, y)
    }
  }
  eye.closePath()
  shape.holes.push(eye)
  const crest = new ExtrudeGeometry(shape, {
    depth: 0.007,
    bevelThickness: 0.0021,
    bevelSize: 0.0016,
    bevelSegments: detail,
    curveSegments: 3 * detail,
  })
  // Bow the face like chased sheet over the carving. Carry the section’s changing slope into the bevel normals too, so a passing lamp travels across the gold instead of flashing the entire face white at once.
  const positions = crest.getAttribute('position')
  const normals = crest.getAttribute('normal')
  const n = new Vector3
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) / 0.056
    positions.setZ(i, positions.getZ(i) + 0.009 * (1 - x * x))
    n.fromBufferAttribute(normals, i)
    n.x += n.z * x * (0.018 / 0.056)
    n.normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
  }
  return ornament(crest)
}
/** A faceted colonette engaged in each stile, from its spreading foot through the long shaft to the knops and needle above its capital. Y is vertical even at the lower corners. */
function colonette(height: number, detail: number) {
  const h = height / 2
  // Only the shaft takes the height of the picture; its footing and capital keep their own scale.
  const foot = [[0, -0.063], [0.026, -0.063], [0.026, -0.051], [0.021, -0.049], [0.021, -0.04], [0.026, -0.037], [0.026, -0.032], [0.014, -0.018], [0.014, -0.013], [0.017, -0.011], [0.017, -0.007], [0.012, -0.004]]
  const capital = [[0.011, 0.007], [0.016, 0.01], [0.016, 0.015], [0.013, 0.017], [0.024, 0.033], [0.027, 0.036], [0.027, 0.044], [0.017, 0.047], [0.012, 0.073], [0.018, 0.082], [0.018, 0.087], [0.011, 0.094], [0, 0.146]]
  const outline = [...foot.map(([r, y]) => new Vector2(r, y - h)), ...capital.map(([r, y]) => new Vector2(r, y + h))]
  return ornament(new LatheGeometry(outline, 8 * detail))
}

export default class ReliquaryFrame extends PortraitFrame {
  override readonly description = 'A miniature Gothic shrine in water-gilt wood. Colonettes rise from spreading bases into slender pinnacles. Each gable in the crown has two lancets under a four-lobed window, all three cut through to the wall behind.'
  override readonly front = -0.004
  override readonly imageDepth = imageDepth
  override readonly reach = 0.146
  override readonly tint = hsl.integer(76, 71, 62)
  override readonly title = 'Reliquary arcade'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget)
    const span = width + 0.068
    const count = Math.min(9, Math.max(3, Math.round(span / 0.13 / 2) * 2 + 1))
    // On broad altarpieces the gables keep their tall proportions: the arcade opens into three crowns instead of stretching the lancets sideways.
    const pitch = Math.min(span / count, 0.138)
    const gap = (span - pitch * count) / 2
    const bays = Array.from({length: count}, (_, i) => {
      const x = i - (count - 1) / 2
      const group = Math.abs(x) <= 1 ? 0 : Math.sign(x)
      const rise = x === 0 ? 1.06 : (Math.abs(x) === 3 ? 0.95 : 0.8)
      return {
        position: [x * pitch + group * gap, height / 2 + 0.05, -0.065] as const,
        scale: [(pitch - 0.001) / 0.1155, rise, 1] as const,
      }
    })
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      [0, place(gable(detail), bays)],
      [0, place(colonette(height, detail), [-1, 1].map(side => ({position: [side * span / 2, 0, -0.031]})))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.6,
      roughness: {
        burnished: 0.22,
        matte: 0.42,
      },
      relief: {
        depth: 0.0013,
        height: surface => carvingByPiece(surface, {
          // Diaper punching in the narrow flat between the two raised fillets.
          members: footprint => {
            const field = band(surface, 0.02, 0.047)
            const x = repeatPhase(surface, 0.033, 0.0335).sub(0.5).abs().mul(2)
            const y = field.t.sub(0.5).abs().mul(2)
            const diamond = x.add(y).sub(1).abs().smoothstep(0.025, 0.17).oneMinus()
            const petal = vec2(x.max(y).sub(0.26), x.min(y)).length().smoothstep(0.04, 0.24).oneMinus()
            const stamp = legible(surface, diamond.max(petal), 0.004, footprint)
            return field.inside.mul(stamp.sub(0.5)).add(0.5).mul(0.0013)
          },
          others: () => float(0.00065),
        }),
      },
    }), new FrameWoodMaterial({timber: walnut})]
  }
}
