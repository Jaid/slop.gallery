import type {Node} from 'three/webgpu'

import {atan, cameraPosition, color, float, mix, mx_noise_float, normalWorldGeometry, positionLocal, positionWorld, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {moonfallCrater} from '#src/lib/gallery/moonfall/config.ts'
import {moonfallTheme as theme} from '#src/lib/gallery/moonfall/palette.ts'
import DimmedSpecularLightingModel from '#src/lib/materials/DimmedSpecularLightingModel.ts'
import {heightNormal, insideBy, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {planarMetalOutputs} from '#src/lib/materials/floors/planarMetalOutputs.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import pixelField from '#src/lib/materials/pixelFields/index.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

import {columns, reach, rows, spread, texel} from './faults.ts'
import {size} from './grain.ts'

type Float = Node<'float'>
type Finish = {
  /** How far the ragged shoulder extends beyond the open gap, relative to slate. */
  chipping: number
  color: Node<'vec3'>
  emissive?: Node<'vec3'>
  height: Float
  metalness: Float
  roughness: Float
  slope?: Node<'vec2'>
  /** color exposed where the finish shears off */
  torn: Node<'vec3'>
}

type Floor = {
  angle: Float
  grain: (point: Node<'vec2'>) => Node<'vec4'>
  p: Node<'vec2'>
  pixel: Float
  radius: Float
}

// Requested as soon as Moonfall’s code is here, so they are often made before its floor is.
const cracks = pixelField('faults', {
  anisotropy: 1,
  blank: [0, 0],
  height: rows,
  mipmaps: false,
  width: columns,
})
const gravel = pixelField('grain', {
  blank: [128, 128, 128, 128],
  height: size,
  width: size,
})
/** Lay the finish, then strike it. The blast breaks straight across joints, with a crushed lip, spalled edges and a few pockets still hot under the rope. All of it shares one draw, including the raised fragments. */
export default class ImpactFloorMaterial extends MeshStandardNodeMaterial {
  constructor(name: string, reflectivity: number, design: (floor: Floor) => Finish) {
    super({
      name,
      envMap: studioEnvironment,
      envMapIntensity: reflectivity,
    })
    lightIndoors(this)
    const p = positionLocal.xz.toVar('floorPoint')
    const pixel = p.fwidth().x.max(p.fwidth().y).toVar('floorPixel')
    const radius = p.length().toVar('floorRadius')
    const angle = atan(p.y, p.x).toVar('floorBearing')
    const grain = (point: Node<'vec2'>) => texture(gravel, point).mul(2).sub(1).toVar()
    const out = radius.sub(moonfallCrater.radius)
    const top = normalWorldGeometry.y.smoothstep(0.1, 0.5)
    const grit = grain(p.mul(1.68))
    const rock = grain(p.mul(0.39).add(grit.xy.mul(0.003)))
    // A fan of pale regolith washes over the upended slabs. Where it thins, little chips are still embedded in the finish.
    const scorched = out.add(rock.x.mul(0.41)).add(grit.y.mul(0.16)).add(mx_noise_float(p.mul(2.1)).mul(0.58))
    const shower = scorched.smoothstep(0.14, 0.98).oneMinus().mul(grit.z.add(grit.x).smoothstep(0.32, 1))
    const crushed = scorched.smoothstep(0.18, 0.34).oneMinus().max(out.smoothstep(0.134, 0.26).oneMinus()).max(shower)
    // Explicit level at the discontinuity of atan. Filter the distances in meters, not the coordinates of the unrolled shock front.
    const radial = vec2(angle.div(2 * Math.PI).add(0.487), out.div(reach))
    const offset = (u: number, v: number) => texture(cracks, radial.add(vec2(u * texel[0], v * texel[1]))).level(float(0)).r
    const field = texture(cracks, radial.add(grit.xy.mul(vec2(0.00009, 0.001)))).level(float(0))
    const width = field.g.mul(spread)
    const scale = width.smoothstep(0, 0.023)
    const cut = field.r.mul(-2).add(1).mul(spread)
    const teeth = grit.y.mul(0.008).add(grit.z.mul(0.002)).add(rock.y.mul(0.012))
    const d = cut.add(teeth.mul(scale.mul(0.71).add(0.29))).sub(0.0058).toVar('faultEdge')
    const resolved = visibleDetail(pixel, width.mul(2).add(0.032)).mul(width.smoothstep(0.0001, 0.0019))
    const gap = insideBy(d, pixel.mul(1.25)).mul(resolved)
    // Central differences on the unrolled shock front give the direction across the split, independent of the camera. The two sides of the pavement pull apart and shear past one another.
    const u = offset(-1, 0).sub(offset(1, 0)).mul(spread / (2 * Math.PI * texel[0])).div(radius)
    const v = offset(0, -1).sub(offset(0, 1)).mul(spread / (reach * texel[1]))
    const ray = p.div(radius)
    const across = ray.mul(v).add(vec2(ray.y.negate(), ray.x).mul(u))
    const shear = vec2(across.y.negate(), across.x).mul(0.98)
    const slip = cut.smoothstep(0, spread).oneMinus().mul(scale).mul(resolved).mul(0.013)
    const moved = p.sub(across.add(shear).mul(slip))
    const finish = design({
      p: moved,
      pixel,
      radius: moved.length(),
      angle: atan(moved.y, moved.x),
      grain,
    })
    const shoulder = width.mul(0.35).add(0.002).add(rock.x.smoothstep(0.19, 0.83).mul(0.016)).mul(finish.chipping)
    const chipped = insideBy(d.sub(shoulder), pixel.max(0.004)).mul(resolved)
    const powder = cut.smoothstep(-0.02, spread).oneMinus().mul(scale).mul(grit.y.mul(0.41).add(0.29)).clamp().mul(resolved)
    const dust = color(theme.slateDust).mul(rock.x.mul(0.25).add(grit.z.mul(0.21)).add(0.51).max(0.22))
    const bare = finish.torn.mul(grit.y.mul(0.68).add(grit.w.mul(0.34)).add(0.87).max(0.18))
    const face = mix(mix(finish.color, dust, crushed.max(powder)), bare, chipped)
    const broken = chipped.max(crushed)
    const chips = grit.x.add(rock.g).add(grit.z.mul(0.55)).smoothstep(0.54, 1.06)
    // A grazing ray sees the newly exposed cross section on the far side of the gap rather than straight down to the melt.
    const look = positionWorld.sub(cameraPosition).normalize()
    const parallax = look.xz.dot(across).div(look.y.abs().max(0.36)).clamp(0, 2).mul(0.014)
    const exposure = d.add(parallax).smoothstep(-0.006, 0.011)
    const wall = exposure.mul(chips.mul(0.39).add(0.19))
    const surface = mix(face, mix(color(theme.slateGap), bare, wall), gap)
    const core = insideBy(d.add(width.mul(0.58)).add(0.002), pixel.max(0.006)).mul(resolved)
    const tongues = rock.x.add(grit.x.mul(0.31)).smoothstep(-0.12, 0.51)
    const heat = out.smoothstep(0.12, 2.54).oneMinus().mul(core.mul(tongues).mul(exposure.oneMinus()).add(gap.mul(0.03))).mul(chips.oneMinus())
    const spill = cut.smoothstep(-0.013, spread).oneMinus().mul(resolved).mul(tongues).mul(out.smoothstep(0, 2.5).oneMinus()).mul(0.15)
    const emission = finish.emissive ?? vec3(0)
    this.colorNode = mix(color(theme.slateGrout), surface, top)
    this.emissiveNode = emission.mul(broken.oneMinus()).add(color(theme.lava).mul(heat.mul(2.25).add(spill))).mul(top)
    this.roughnessNode = mix(finish.roughness, float(0.95), broken)
    this.metalnessNode = finish.metalness.mul(broken.oneMinus()).mul(top)
    // Return broad highlights rather than sharp screen-space reflections from every flake of pyrite or brass.
    this.mrtNode = planarMetalOutputs()
    const relief = d.smoothstep(-0.006, shoulder).oneMinus().mul(width.min(0.008).add(0.001)).mul(resolved)
    const rise = mix(finish.height, rock.y.mul(0.005).add(grit.x.mul(0.0015)), crushed).sub(relief.mul(chips.mul(-0.43).add(1)))
    const slope = finish.slope?.mul(broken.oneMinus())
    const normal = slope ? worldNormalToView(normalWorldGeometry.sub(vec3(slope.x, 0, slope.y))) : undefined
    this.normalNode = heightNormal(rise.mul(top), normal)
  }

  override setupLightingModel() {
    // The planet is almost at floor level. Keep its long grazing highlight from washing out the surface.
    return new DimmedSpecularLightingModel(0.55)
  }
}
