import type {OrbGlassOptions, OrbRay} from '../base/OrbGlassMaterial.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {Break, float, Fn, If, Loop, mix, modelWorldMatrix, reflect, select, smoothstep, time, vec2, vec3, vec4} from 'three/tsl'

import {line} from '#src/lib/materials/filters.ts'
import foldedStar, {bearing} from '#src/lib/materials/foldedStar.ts'

import OrbGlassMaterial from '../base/OrbGlassMaterial.ts'
import {coverage, rgb, spinAroundY} from '../lib/fill.ts'

// Three round indent molds pressed into the silvered ball at its equator. All dimensions are in radii of the outer glass.
const ball = 0.6
const inset = {
  center: 0.725,
  radius: 0.342,
}
const spacing = Math.PI * 2 / 3
const lipHeight = (ball ** 2 + inset.center ** 2 - inset.radius ** 2) / (2 * inset.center)
const lipRadius = Math.sqrt(ball ** 2 - lipHeight ** 2)
const ruby = rgb(hsl.integer(18, 98, 43))
const spruce = rgb(hsl.integer(164, 87, 38))
const gilt = rgb(hsl.integer(78, 91, 77))
const silver = rgb(hsl.integer(198, 18, 92))
const up = vec3(0, 1, 0)
/** The interval the ray spends inside a sphere; the discriminant also gives a continuous silhouette to filter. */
function sphere(origin: Node<'vec3'>, direction: Node<'vec3'>, radius: number) {
  const middle = origin.dot(direction).negate()
  const chordSq = float(radius ** 2).sub(origin.add(direction.mul(middle)).lengthSq())
  const half = chordSq.max(0).sqrt()
  return {
    near: middle.sub(half),
    far: middle.add(half),
    chordSq,
  }
}
/** One serrated holly leaf, pointing along `axis`: the gilt outline and midrib show through the green enamel. */
function leaf(point: Node<'vec2'>, axis: Node<'vec2'>, length: number) {
  const t = point.dot(axis).div(length).clamp()
  const across = point.dot(vec2(axis.y, axis.x.negate())).abs()
  const width = t.mul(Math.PI).sin().max(0).pow(0.8).mul(t.mul(3 * Math.PI).sin().abs().mul(-0.4).add(1)).mul(0.102)
  const edge = width.sub(across).min(point.dot(axis)).min(float(length).sub(point.dot(axis)))
  const shape = coverage(edge)
  return {
    shape,
    gold: coverage(float(0.008).sub(edge.min(across))).mul(shape),
  }
}
/** The stamped brass cap with its scalloped skirt, rolled lip and round hanging wire. Only the small volume around the neck needs marching. */
const capDistance = Fn(([p]: [Node<'vec3'>]) => {
  const radius = p.xz.length()
  const rib = bearing(p.z, p.x).mul(16).cos()
  const skirt = radius.sub(float(0.147).add(rib.mul(0.008)).add(smoothstep(0.43, 0.54, p.y).oneMinus().mul(0.029)))
  const bottom = rib.mul(-0.013).add(0.436).sub(p.y)
  const cap = skirt.max(bottom).max(p.y.sub(0.554)).sub(0.003)
  const lip = vec2(radius.sub(0.142), p.y.sub(0.549)).length().sub(0.012)
  const wire = vec2(p.xy.sub(vec2(0, 0.669)).length().sub(0.118), p.z).length().sub(0.013)
  return cap.min(lip).min(wire)
})

/** Antique reflector bauble: red lacquer over silver, three recessed fluted stars and a crimped brass crown, suspended in the orb like a keepsake under glass. */
export default class ReflectorOrbMaterial extends OrbGlassMaterial {
  constructor(options: OrbGlassOptions) {
    super(options, {
      name: 'orb-christmas',
      fillIor: 1.16,
      tint: hsl.integer(85, 24, 96),
    })
  }

  protected override fill(ray: OrbRay) {
    const turn = time.mul(0.19).add(0.18)
    const origin = spinAroundY(ray.origin, turn).toVar()
    const direction = spinAroundY(ray.direction, turn).toVar()
    const key = vec3(-0.48, 0.72, 0.5).normalize()
    const shade = (pigment: Node<'vec3'>, normal: Node<'vec3'>, metal: Node<'float'>) => {
      // The bauble’s silvering has its own dark and light to reflect, even where screen space has no room behind the viewer. Keep the two tall windows and little candle flames fixed while the bauble turns under them.
      const world = (v: Node<'vec3'>) => modelWorldMatrix.mul(vec4(spinAroundY(v, turn.negate()), 0)).xyz.normalize()
      const r = world(reflect(direction, normal)).toVar()
      const across = r.x.mul(0.82).add(r.z.mul(0.57))
      const panes = smoothstep(0.11, 0.2, across.abs()).oneMinus().mul(smoothstep(0.007, 0.027, across.abs())).mul(smoothstep(-0.14, 0.02, r.y)).mul(smoothstep(0.71, 0.86, r.y).oneMinus()).mul(smoothstep(0.1, 0.3, r.z))
      const softbox = r.dot(vec3(0.83, 0.27, -0.49)).smoothstep(0.86, 0.97)
      const flame = vec2(bearing(r.x, r.z).mul(3).sin().mul(0.23), r.y.sub(0.14)).length().smoothstep(0.014, 0.058).oneMinus()
      const field = vec3(0.095, 0.086, 0.1).add(vec3(0.68, 0.79, 1).mul(r.y.smoothstep(0.08, 0.71))).add(vec3(0.54, 0.31, 0.18).mul(r.y.smoothstep(-0.7, -0.22).oneMinus()))
      const reflection = field.add(vec3(2.4, 2.25, 2.15).mul(panes)).add(vec3(1.2, 1.3, 1.65).mul(softbox)).add(vec3(1.95, 1.25, 0.49).mul(flame))
      const diffuse = world(normal).dot(key).mul(0.38).add(0.57)
      const dyed = pigment.mul(reflection.mul(metal.mul(0.78).add(0.5)).add(diffuse.mul(metal.mul(-0.81).add(1))))
      const skim = normal.dot(direction).abs().oneMinus().clamp().pow(4)
      return dyed.add(reflection.mul(skim.mul(0.21).add(0.042)))
    }
    const fromCenter = origin.sub(vec3(0, -0.12, 0))
    const shell = sphere(fromCenter, direction, ball)
    const skin = fromCenter.add(direction.mul(shell.near)).toVar()
    const longitude = bearing(skin.x, skin.z)
    const latitude = skin.y.div(ball).abs()
    const capLine = latitude.sub(longitude.mul(8).cos().mul(0.05)).sub(0.65)
    const paint = mix(ruby, spruce, coverage(capLine))
    const pinstripe = line(capLine, 0.016).max(line(capLine.add(0.057), 0.007)).max(line(latitude.sub(0.89), 0.013))
    // Two holly leaves and three berries painted between successive indent mouths.
    const between = longitude.div(spacing).fract().sub(0.5).mul(spacing)
    const sprig = vec2(between, skin.y.div(ball).add(0.08))
    const left = leaf(sprig, vec2(-0.86, 0.51).normalize(), 0.36)
    const right = leaf(sprig, vec2(0.56, 0.83).normalize(), 0.42)
    const berries = sprig.sub(vec2(-0.056, -0.034)).length().min(sprig.sub(vec2(0.05, 0.008)).length()).min(sprig.sub(vec2(0.034, -0.101)).length())
    const foliage = mix(paint, spruce, left.shape.max(right.shape))
    const painted = mix(foliage, ruby.mul(1.7), coverage(float(0.058).sub(berries)))
    const foil = pinstripe.max(left.gold.max(right.gold).mul(coverage(berries.sub(0.058)))).max(line(berries.sub(0.058), 0.006))
    // If the ray enters the ball through the mouth of an indent, it sees the far (concave) face of that mold instead. If that is beyond the back of the ball it sees straight past the lip.
    const moldAngle = longitude.div(spacing).add(0.5).floor().mul(spacing)
    const axis = vec3(moldAngle.sin(), 0, moldAngle.cos()).toVar()
    const side = up.cross(axis)
    const center = axis.mul(inset.center)
    const mold = sphere(fromCenter.sub(center), direction, inset.radius)
    const inBowl = skin.dot(axis).greaterThan(lipHeight)
    const well = fromCenter.add(direction.mul(mold.far)).sub(center).toVar()
    const disc = vec2(well.dot(side), well.y).div(lipRadius)
    const star = foldedStar(disc.div(0.94), 8, 0.49)
    const crest = coverage(star.edge)
    const radius = disc.length()
    // Embossed fan folds in the silver star carry the highlight from one facet to the next as it turns.
    const pleat = side.mul(star.facet.x).add(up.mul(star.facet.y))
    const innerNormal = well.negate().div(inset.radius).add(pleat.mul(crest.mul(0.51).add(0.14))).normalize()
    const centerBead = coverage(float(0.125).sub(radius))
    const bezel = coverage(radius.sub(0.925)).max(line(radius.sub(0.2), 0.019)).max(line(star.edge, 0.018))
    const lining = mix(mix(spruce, silver, crest), gilt, bezel)
    const lip = line(skin.dot(axis).sub(lipHeight).add(0.006), 0.009)
    const gilding = foil.max(lip)
    const beadNormal = side.mul(disc.x).add(up.mul(disc.y)).add(axis.mul(float(0.126 ** 2).sub(disc.lengthSq()).max(0).sqrt())).normalize()
    const bodyColor = select(inBowl, mix(lining, ruby, centerBead), mix(painted, gilt, gilding))
    const bodyNormal = select(inBowl, mix(innerNormal, beadNormal, centerBead).normalize(), skin.div(ball))
    const solid = coverage(shell.chordSq).mul(select(inBowl, coverage(shell.far.sub(mold.far)), 1)).toVar()
    const color = shade(bodyColor, bodyNormal, select(inBowl, 1, gilding)).mul(solid).toVar()
    // Only march the cap if its bounding sphere lies in front of the visible bauble. The background around the hoop stays transmissive.
    const neck = sphere(origin.sub(vec3(0, 0.59, 0)), direction, 0.265)
    const stop = neck.far.min(select(solid.greaterThan(0.5), select(inBowl, mold.far, shell.near), ray.length))
    If(neck.chordSq.greaterThan(0).and(neck.near.lessThan(stop)), () => {
      const depth = neck.near.toVar()
      Loop(44, () => {
        const p = origin.add(direction.mul(depth))
        const d = capDistance(p).toVar()
        If(d.lessThan(0.0007), () => {
          const e = 0.0006
          const n = vec3(capDistance(p.add(vec3(e, 0, 0))), capDistance(p.add(vec3(0, e, 0))), capDistance(p.add(vec3(0, 0, e)))).sub(d).normalize()
          color.assign(shade(gilt, n, float(1)))
          solid.assign(1)
          Break()
        })
        depth.addAssign(d.mul(0.78))
        If(depth.greaterThan(stop), () => {
          Break()
        })
      })
    })
    return {
      radiance: color,
      transmittance: solid.oneMinus(),
    }
  }
}
