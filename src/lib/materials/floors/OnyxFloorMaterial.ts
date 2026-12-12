import type {FloorOrigin} from './layout.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {repeat} from '../sdf.ts'
import {floorPlane, stripe, tileAt} from './layout.ts'

const leafWidth = 0.74
const leafDepth = 1.05

/** Green onyx cut in consecutive leaves and opened like a book twice. A new block begins at the edge of each four-leaf panel. */
export default class OnyxFloorMaterial extends PlanarMirrorMaterial {
  constructor(center: FloorOrigin, reflections = true) {
    const {pixel, point} = floorPlane(center)
    const panel = tileAt(point.add(vec2(leafWidth, leafDepth)), leafWidth * 2, leafDepth * 2)
    const leaf = panel.local.abs()
    // A narrow verde fillet frames each matched quartet where one quarry block gives way to the next.
    const fillet = stripe(panel.edge, 0.008, pixel)
    const edge = panel.edge.sub(0.008).abs().min(leaf.x).min(leaf.y)
    const joint = stripe(edge, 0.001, pixel)
    super(null, {
      color: hsl.integer(0, 0, 100),
      roughness: reflections ? 0.26 : 0.36,
      reflection: reflections ? {
        strength: 0.085,
        grazingStrength: 0.27,
        loss: 2,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'Bookmatched green onyx'
    // Four successive 18 mm slices of the same deposit. The folds open into butterflies but the small inclusions don’t simply repeat in reverse.
    const block = mx_cell_noise_vec3(panel.id)
    const cut = float(panel.local.x.greaterThan(0)).add(float(panel.local.y.greaterThan(0)).mul(2)).mul(0.018)
    const q = leaf.add(block.xy.mul(43))
    const folds = mx_noise_float(vec3(q.mul(vec2(2.6, 1.4)), cut.mul(2)))
    const slice = q.add(vec2(cut, cut.mul(-0.6)))
    const wisps = mx_noise_float(slice.mul(8.5))
    const cloud = mx_noise_float(slice.mul(27))
    const bed = leaf.y.mul(0.86).sub(leaf.x.mul(block.z.mul(0.87).add(0.34))).add(folds.mul(0.31)).add(wisps.mul(0.036)).add(cloud.mul(0.006)).add(cut.mul(0.16)).add(block.x.mul(7))
    const pool = bed.mul(block.y.mul(7).add(8)).sin().add(folds.mul(0.8)).smoothstep(-0.88, 0.82)
    const body = mix(color(hsl.integer(165, 38, 38)), color(hsl.integer(119, 34, 70)), pool)
    // The feathering runs across the beds: fine calcite fibers in cloudy masses, not ridges on the polished face.
    const fibers = mx_noise_float(vec2(slice.x.add(slice.y.mul(0.75)).mul(170), slice.y.mul(34))).mul(visibleDetail(pixel, 0.009))
    const plume = wisps.add(cloud.mul(0.51)).add(fibers.mul(0.34))
    const phase = bed.mul(35).add(pool.mul(3)).add(plume.mul(0.7))
    const veil = phase.cos().smoothstep(-0.48, 0.94).mul(pool.mul(0.41).add(0.32))
    const milk = color(hsl.integer(93, 23, 86))
    const calcite = mix(body, milk, veil.add(plume.smoothstep(0.18, 0.84).mul(0.25)))
    const iron = stripe(repeat(bed.add(cloud.mul(0.004)), 0.29), 0.0045, pixel).mul(plume.smoothstep(-0.28, 0.23))
    const stone = mix(calcite, color(hsl.integer(61, 56, 46)), iron.mul(0.9))
    const thread = repeat(bed.add(folds.mul(0.017)).add(cloud.mul(0.003)), 0.047)
    const lace = stripe(thread, 0.0015, pixel).mul(visibleDetail(pixel, 0.035)).mul(plume.smoothstep(-0.35, 0.22))
    const surface = mix(stone, milk, lace.mul(0.52)).mul(wisps.mul(0.055).add(cloud.mul(0.08)).add(fibers.mul(0.09)).add(1))
    const framed = mix(surface, color(hsl.integer(156, 22, 34)).mul(cloud.mul(0.09).add(1)), fillet)
    this.colorNode = mix(framed, color(hsl.integer(132, 11, 43)), joint)
    const bevel = stripe(edge, 0.0026, pixel)
    this.roughnessNode = mix(float(this.roughness).add(veil.mul(0.08)).add(iron.mul(0.12)), float(0.68), bevel)
    // Mineral bands lie beneath the polish; the only relief is the bevel and the slight ripple left by the lap.
    const polish = mx_noise_float(point.mul(5)).mul(0.00009)
    this.normalNode = heightNormal(edge.smoothstep(0.0008, 0.0035).mul(0.00065).mul(visibleDetail(pixel, 0.008)).add(polish))
  }
}
