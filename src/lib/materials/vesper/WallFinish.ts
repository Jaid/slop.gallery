import type {Node} from 'three/webgpu'

import {float, mix, modelPosition, normalGeometry, positionLocal, roughness, select, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {corniceBands, defaultBaseboardHeight, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import {vesper} from '#src/lib/gallery/vesper.ts'
import {insideBy, slopeNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {metalFinishes} from '#src/lib/materials/metals.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'
import {openingArc} from '#src/lib/placement/wallGeometry.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'
import walls from '#src/rooms/vesper/walls.ts'

import pixelField from '../pixelFields/index.ts'
import {fieldBottom, fieldTop} from './field.ts'
import {size as mottling} from './limeAndLeaf.ts'

type Float = Node<'float'>
type Pair = Node<'vec2'>
type RGB = Node<'vec3'>

const door = walls.east.holes.lobby
const arc = openingArc(door)
const corniceBottom = walls.west.height - corniceBands[0].drop - corniceBands[0].height / 2
export const bandWidth = 0.12

/** All four meshes are built in the same frame: +x to the viewer’s right, y from the floor. Measure to the actual return of the casing, not the rectangular bounds of the opening. */
function layout() {
  const p = positionLocal.xy.toVar()
  const origin = modelPosition.xz.sub(vec2(...vesper.center))
  const east = origin.x.greaterThan(1)
  const south = origin.y.greaterThan(1)
  const west = origin.x.lessThan(-1)
  const half = select(west.or(east), float(vesper.size[1] / 2), float(vesper.size[0] / 2))
  const end = half.sub(wallFace).sub(p.x.abs())
  const doorCenter = select(east, float(door.u), float(walls.south.holes!.sienna.u))
  const jamb = vec2(p.x.sub(doorCenter), p.y.sub(arc.center).max(0))
  const arch = select(east.or(south), jamb.length().sub(arc.radius + wallOpeningTrim), float(30))
  const side = end.min(arch)
  const across = p.y.sub(fieldBottom).min(float(fieldTop).sub(p.y))
  // Miter the two runs where the rail turns the corner or meets a jamb.
  const edge = across.min(side.sub(bandWidth)).toVar()
  const sideNormal = select(end.lessThan(arch), vec2(p.x.sign().negate(), 0), jamb.div(jamb.length().max(0.001)))
  const upright = side.sub(bandWidth).lessThan(across)
  const inward = select(upright, sideNormal, vec2(0, float((fieldBottom + fieldTop) / 2).sub(p.y).sign()))
  const footprint = p.fwidth()
  const pixel = footprint.x.max(footprint.y).max(0.00001)
  const cross = inward.abs().dot(footprint).max(0.00001)
  return {
    p,
    edge,
    inward,
    pixel,
    cross,
    half,
    east,
    south,
    west,
    side,
    doorCenter,
    doorRadius: arc.radius + wallOpeningTrim + bandWidth,
  }
}

/** One finish for the whole room, including the dado, the band below the cornice and the narrow return round both arches. The relief lives in the shading normal, never out on the plane of a picture or its card. */
export default abstract class WallFinish extends MeshStandardNodeMaterial {
  protected readonly grain: ReturnType<WallFinish['ground']>
  protected readonly wall = layout()

  constructor(name: string) {
    super({
      name,
      envMapIntensity: 0.53,
    })
    this.grain = this.ground()
    this.envMap = studioEnvironment
    // The softboxes stand in for the two skylights. Attenuate indirect light after sundown so a dark gallery doesn’t have a self-lit picture wall.
    this.aoNode = daylight.dot(vec3(0.25, 0.6, 0.15)).smoothstep(0, 1.45).mul(0.69).add(0.31)
    // Soft light from the studio, not a sharp screen-space echo of the artwork in the gilding behind it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** The ground, gilding and raised work share the lighting, all the way down to a single draw for an uninterrupted wall. */
  protected finish({ground, dado, gold, slope, gloss, relief = 1, border, braid}: {
    border: RGB
    braid?: Float
    dado: RGB
    gloss: Float
    gold: Float
    ground: RGB
    relief?: number
    slope: Pair
  }) {
    const {p, edge, pixel, cross, inward, side} = this.wall
    const {wash, tooth, fleck, grit, scumble} = this.grain
    const face = float(normalGeometry.z.greaterThan(0.99))
    const field = insideBy(edge.negate(), cross).mul(face)
    const band = insideBy(edge.add(bandWidth).negate(), cross).mul(face)
    // Two rounded fillets and a slip on the inside, picked out in leaf. Integrate both sides of each stroke separately when it gets smaller than a pixel.
    const fillet = (center: number, radius: number) => {
      const d = edge.add(center)
      const coverage = insideBy(d.sub(radius), cross).sub(insideBy(d.add(radius), cross))
      const tilt = d.div(radius).clamp(-1, 1).mul(coverage).mul(visibleDetail(cross, radius * 5))
      return {
        coverage,
        tilt,
      }
    }
    const outside = fillet(0.102, 0.008)
    const inside = fillet(0.012, 0.007)
    const slip = fillet(0.032, 0.002)
    const rule = outside.coverage.max(inside.coverage).max(slip.coverage).max(braid ?? float(0))
    const rim = outside.tilt.add(inside.tilt).add(slip.tilt)
    const bead = edge.add(0.063).mul(95).sin().mul(0.24).mul(band.sub(field))
    const mold = inward.mul(rim.mul(-0.74).sub(bead))
    const cast = edge.abs().smoothstep(0, 0.019).mul(0.25).add(0.75)
    const base = mix(mix(dado, border, band), ground, field).mul(cast)
    // The polish is patchy. In the deepest pores the red-brown size still shows through the foil.
    const polish = wash.mul(1.15).add(grit.mul(0.85)).add(fleck.mul(0.46)).add(0.6).clamp()
    const pits = fleck.negate().sub(grit.mul(0.34)).smoothstep(0.29, 0.54)
    const leaf = mix(vec3(0.54, 0.23, 0.055), vec3(...metalFinishes.gold.color), polish)
    const gilded = gold.mul(field).add(rule.mul(face)).clamp().mul(pits.mul(-0.73).add(1)).toVar()
    const foot = p.y.sub(defaultBaseboardHeight).min(float(corniceBottom).sub(p.y))
    const shade = foot.min(side).smoothstep(0, 0.16).mul(0.34).add(0.66)
    const broken = fleck.mul(0.18).sub(pits.mul(0.23)).add(1)
    // A subpixel mix of leaf and plaster must not create a bright diffuse yellow halo. Metallic coverage removes diffuse light from the leaf, not from its ground.
    const coverage = gilded.mul(gilded.mul(0.61).add(0.39))
    this.colorNode = mix(base, leaf, coverage).mul(broken).mul(shade)
    this.metalnessNode = gilded.mul(0.76)
    // A pixel spanning both flanks of a ridge sees a wider highlight, not two pinpricks flashing in and out of view. Broaden the lobe as we flatten the relief.
    const far = pixel.smoothstep(0.001, 0.009)
    const diffuse = mix(float(0.39), gloss, field).add(scumble.mul(0.16))
    const satin = polish.mul(-0.1).add(0.421).add(far.mul(0.14))
    this.roughnessNode = mix(diffuse, satin, gilded).add(fleck.mul(0.065)).add(pits.mul(0.13)).clamp(0.29, 0.8)
    const surface = slope.mul(field).add(mold).mul(visibleDetail(pixel, 0.2)).mul(far.mul(-0.45).add(1))
    this.normalNode = slopeNormal(surface.add(tooth.mul(gilded.mul(0.155).add(0.115 * relief))).mul(face))
  }

  /** The stamp repeats, never the finish. Use independent scales and offsets for the underlying color, drift of the drawing, wear and the fine tooth that breaks up reflections. */
  private ground() {
    const {p} = this.wall
    const q = p.add(modelPosition.xz.mul(vec2(1.47, 2.25)))
    const map = pixelField('limeAndLeaf', {
      anisotropy: graphicsProfile.surfaceAnisotropy,
      blank: [128, 128, 128, 128],
      height: mottling,
      width: mottling,
    })
    const noise = (at: Pair) => texture(map, at).sub(0.5).toVar()
    const cloud = noise(q.mul(0.107))
    const scumble = noise(q.mul(0.423))
    const grit = noise(q.mul(1.67))
    const dust = noise(q.mul(4.3))
    const tooth = grit.rg.add(dust.gr.mul(0.8)).add(scumble.rg.mul(0.42))
    const fleck = grit.a.add(dust.a.mul(0.8))
    const wash = cloud.b.add(scumble.b.mul(0.66)).add(grit.b.mul(0.36))
    const shift = cloud.ba.mul(0.012).add(scumble.ab.mul(0.0045)).add(grit.ba.mul(0.0015)).add(dust.ab.mul(0.0008))
    return {
      wash,
      tooth,
      fleck,
      shift,
      scumble: scumble.b,
      grit: grit.b,
    }
  }
}
