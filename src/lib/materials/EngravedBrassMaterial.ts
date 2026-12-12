import type {Texture} from 'three/webgpu'

import MetalMaterial from 'metal-materials'
import {color, float, luminance, mix, normalGeometry, positionLocal, texture, vec2} from 'three/tsl'

import engravedPlate from '../gallery/engravedPlate.ts'
import MaterialOutputsNode from '../rendering/MaterialOutputsNode.ts'
import {heightNormal, visibleDetail} from './filters.ts'
import {metalFinishes} from './metals.ts'
import {studioEnvironment} from './studio.ts'

/**
 * The gallery’s brushed brass engraved like a plaque, for a plate made by `EngravedPlate`, centered on its local origin with its face toward +z. `lettering`, white where the graver cut, spans the face; the cuts are filled with black wax, matte and not metal, and their walls catch the light along every letter.
 * The cuts’ walls fade before they could shimmer, so from afar only the black lettering on satin brass remains.
 */
export default class EngravedBrassMaterial extends MetalMaterial {
  constructor(lettering: Texture) {
    super(metalFinishes.engravedBrass, {environment: studioEnvironment})
    const {graph} = this
    const [width, height] = engravedPlate.size
    const p = positionLocal
    const face = normalGeometry.z.smoothstep(0.5, 0.9)
    const cut = texture(lettering, p.xy.div(vec2(width, height)).add(0.5)).r.mul(face).toVar('engravedCut')
    const footprint = p.x.fwidth().max(p.y.fwidth())
    const reflectance = mix(graph.reflectance, color(0x18_15_10), cut)
    const metalness = graph.metalness.mul(cut.oneMinus())
    const roughness = mix(graph.roughness, float(0.65), cut)
    this.colorNode = reflectance
    this.metalnessNode = metalness
    this.roughnessNode = roughness
    this.normalNode = heightNormal(graph.relief.sub(cut.mul(engravedPlate.depth).mul(visibleDetail(footprint, 0.002))))
    // The screen-space reflections weigh what they add by metalness alone, which would mirror the terrazzo’s chips over the lettering as brightly as in gold; they get brass’ dimmer reflectance instead, and none in the cuts.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(luminance(reflectance).mul(metalness), roughness)})
  }
}
