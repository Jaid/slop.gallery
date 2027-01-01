import type {Design} from './Design.ts'

import renderCanvasTexture from 'canvas-textures/three'
import StableRandom from 'stable-random'
import {attribute, cameraPosition, cameraProjectionMatrix, color, float, mix, modelWorldMatrix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, screenSize, texture, uv, varying, vec2, vec3, vec4} from 'three/tsl'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalNodeMaterial, MirroredRepeatWrapping, RepeatWrapping} from 'three/webgpu'

import {siennaRugSize} from '#src/lib/gallery/sienna.ts'
import Cartoon from '#src/lib/materials/Cartoon.ts'
import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

const anisotropy = graphicsProfile.surfaceAnisotropy
const size = 256
/** Four independent spools of randomness. Mips average the fiber and knot variation well before it could alias. */
function yarns() {
  const random = new StableRandom({seed: 'Spinning'})
  const data = random.bytes({size: size * size * 4})
  const map = new DataTexture(data, size, size)
  map.name = 'Sienna yarns'
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = anisotropy
  map.needsUpdate = true
  return map
}

/** The drawing is rasterized just once, at knot scale. Its coordinates are independent of the screen and of the wear. */
export default class Wool extends MeshPhysicalNodeMaterial {
  constructor({name, quarter, draw, fringe, flat}: Design) {
    super({
      roughness: 0.94,
      diffuseRoughness: 1,
      envMapIntensity: 0.08,
      specularIntensity: 0.22,
    })
    this.name = name
    const [w, h] = siennaRugSize
    const width = w / (quarter ? 2 : 1)
    const depth = h / (quarter ? 2 : 1)
    const design = renderCanvasTexture({
      name,
      width: width * 1000,
      height: depth * 1000,
      resolution: quarter ? 0.5 : 1 / 3,
      anisotropy,
      retain: false,
      draw(ctx) {
        if (!quarter) {
          ctx.translate(width * 500, depth * 500)
        }
        draw(new Cartoon(ctx))
      },
    })
    design.flipY = false
    if (quarter) {
      design.wrapS = MirroredRepeatWrapping
      design.wrapT = MirroredRepeatWrapping
    }
    const yarn = yarns()
    this.addEventListener('dispose', () => {
      design.dispose()
      yarn.dispose()
    })
    // Occlusion at the roll and in the tassels, whether the yarn is loose, then a lower-detail xz position.
    const binding = attribute('binding', 'vec4')
    const loose = binding.y
    // Close the forks into broad, scalloped bundles when the slivers of wood between the cords are too narrow to resolve. Fast mode doesn’t have temporal antialiasing to help with this.
    const eye = cameraPosition.sub(modelWorldMatrix.mul(positionGeometry).xyz)
    const across = eye.y.abs().div(eye.xy.length().max(0.001))
    const pixels = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).mul(0.5).div(eye.length().max(0.01))
    const gather = varying(pixels.mul(across).smoothstep(340, 760).oneMinus().mul(loose))
    const gathered = mix(positionGeometry.xz, binding.zw, gather)
    this.positionNode = vec3(gathered.x, positionGeometry.y, gathered.y)
    const p = positionLocal.xz
    const footprint = p.fwidth().max(0.00001)
    // Slight bow in the courses and a wandering beat. Noise at finer scales rides on the coarser one, so even the clumps don’t tile.
    const broad = texture(yarn, p.mul(vec2(1.9 / size, 1.34 / size))).sub(0.5).toVar()
    const course = uv().add(broad.xy.mul(0.022))
    const stroke = texture(yarn, course.mul(vec2(16 / size, 6 / size))).sub(0.5).toVar()
    const drift = texture(yarn, course.mul(vec2(1.2 / size, 39 / size))).sub(0.5).toVar()
    const cloth = course.add(stroke.zw.mul(0.0032)).add(drift.xy.mul(0.0016)).toVar()
    const strand = mix(cloth, uv().mul(vec2(1.26, 0.32)).add(p.mul(0.13)), loose)
    const clump = texture(yarn, strand.mul(vec2(94 / size, 173 / size))).sub(0.5).toVar()
    const tuft = texture(yarn, strand.mul(flat ? vec2(126 / size, 357 / size) : vec2(305 / size, 256 / size))).sub(0.5).toVar()
    const slub = texture(yarn, strand.mul(flat ? vec2(15 / size, 208 / size) : vec2(175 / size, 37 / size))).sub(0.5).toVar()
    const fiber = texture(yarn, strand.mul(vec2(2370 / size, 885 / size))).sub(0.5).toVar()
    // Gather the dye in individual knots, leaving the derivatives of the unperturbed cartoon to choose the filter ellipse.
    const spacing = flat ? vec2(0.0048, 0.003) : vec2(0.0036, 0.0042)
    const phase = strand.div(spacing).add(clump.xy.mul(flat ? 0.11 : 0.27)).add(fiber.xy.mul(0.16)).toVar()
    const detail = visibleDetail(footprint.x.max(footprint.y), flat ? 0.003 : 0.0036).mul(loose.oneMinus())
    // Slow the pattern down at the crown of the knot, then let the dyes bleed through a few fibers where they meet.
    const offset = phase.fract().smoothstep(0.08, 0.92).sub(0.5).mul(spacing).mul(detail).mul(-0.54)
    const scale = vec2(1 / width, 1 / depth)
    const coords = uv().mul(scale)
    const knots = cloth.add(offset).add(tuft.xy.mul(0.0038)).add(fiber.zw.mul(0.0026))
    const dye = texture(design, knots.mul(scale).add(quarter ? 0 : 0.5)).grad(coords.dFdx(), coords.dFdy()).rgb.toVar()
    // A diagonal traffic lane between the arches, flecks of exposed foundation and the paler sides of flattened fibers.
    const lane = p.x.add(p.y.mul(0.66)).add(broad.z.mul(0.55)).abs().smoothstep(0.22, 1.05).oneMinus()
    const worn = broad.a.mul(0.72).add(stroke.x.mul(0.62)).add(clump.w.mul(0.32)).add(lane.mul(0.45)).smoothstep(0.1, 0.83).toVar()
    const pale = vec3(0.121, 0.118, 0.143)
    const faded = mix(dye, pale, worn.mul(tuft.z.mul(0.13).add(slub.z.mul(0.075)).add(0.102)))
    const view = cameraPosition.sub(positionWorld).normalize()
    const nap = view.z.add(view.x.mul(broad.y.mul(0.51).add(stroke.y.mul(0.39)))).mul(worn.mul(-0.36).add(1))
    const luster = nap.mul(flat ? 0.16 : 0.4).add(view.y.abs().oneMinus().pow(2).mul(0.12))
    const abrash = drift.z.mul(flat ? 0.34 : 0.23).add(slub.z.mul(flat ? 0.38 : 0.2)).add(broad.x.mul(0.16)).add(stroke.w.mul(0.16))
    const ridges = phase.mul(Math.PI * 2)
    const rib = ridges.cos().mul(detail)
    const beat = flat ? rib.y.mul(0.46).add(rib.x.mul(0.14)) : rib.x.add(rib.y).mul(0.21)
    const tooth = clump.z.mul(0.28).add(tuft.w.mul(0.7)).add(fiber.x.mul(1.02)).sub(beat)
    const body = faded.mul(luster.add(abrash).add(1).max(0.22)).mul(drift.rgb.mul(0.14).add(1))
    // Twist several threads together along each fork of the fringe.
    const cord = uv().x.mul(3130).add(uv().y.mul(27)).add(tuft.x.mul(2.55)).add(fiber.w.mul(1.86)).cos().mul(visibleDetail(uv().x.fwidth(), 0.002))
    const groove = uv().x.abs().mul(1 / fringe.spacing).smoothstep(0.28, 0.49).mul(visibleDetail(uv().x.fwidth(), fringe.spacing))
    // A few transverse wraps of linen tie the tassel just beyond the roll.
    const tie = uv().y.sub(fringe.length * 0.146).abs().smoothstep(0.002, 0.006).oneMinus().mul(visibleDetail(uv().y.fwidth(), 0.014))
    const wraps = uv().y.mul(2970).sub(uv().x.mul(239)).add(fiber.z).cos().mul(visibleDetail(uv().y.fwidth(), 0.002))
    const ends = color(fringe.color).mul(mix(cord, wraps, tie).mul(0.59).mul(gather.oneMinus()).add(1)).mul(groove.mul(-0.56).add(1))
    const shade = mix(binding.x, binding.x.mul(0.41).add(0.151), gather)
    const wool = mix(body, ends, loose).mul(shade).mul(tooth.mul(loose.mul(-0.11).add(1)).add(1).max(0.16)).toVar()
    const rolled = float(1).sub(binding.x).mul(loose.oneMinus())
    const edge = rolled.mul(0.21).mul(tuft.z.mul(1.4).add(1))
    this.colorNode = wool.mul(0.81).add(edge.mul(vec3(0.3, 0.08, 0.06)))
    this.sheenNode = wool.mul(0.38).add(0.003)
    this.sheenRoughnessNode = float(0.64)
    this.roughnessNode = worn.mul(-0.13).add(0.96)
    const slopes = tuft.xy.mul(0.54).add(clump.xy.mul(0.24)).add(fiber.yz.mul(0.66)).add(stroke.yz.mul(0.09)).add(ridges.sin().mul(detail).mul(flat ? vec2(0.09, 0.25) : vec2(0.19)))
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slopes.x, rolled, slopes.y)))
  }
}
