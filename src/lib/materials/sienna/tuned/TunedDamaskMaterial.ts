import hsl from 'okhsl'
import {color, float, mix, modelPosition, roughness, texture, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {damaskRepeat} from '../../damask/motif.ts'
import {heightNormal, insideBy, visibleDetail} from '../../filters.ts'
import pixelField from '../../pixelFields/index.ts'
import {size as grainSize} from '../../vesper/limeAndLeaf.ts'
import {halfWidth} from '../field.ts'
import wallLayout from '../wallLayout.ts'
import {height, reach, width} from './damaskDie.ts'

const {surfaceAnisotropy: anisotropy} = graphicsProfile
/** how many columns run from the middle of a main wall to its corner: an even number, so the walls of the vestibule, half as wide, end on a whole column as well */
const columns = 20
/** the width of a column, 5 mm narrower than the original’s */
const pitch = halfWidth / columns

/**
 * The Sienna’s original damask, printed from a die instead of drawn anew in every pixel: one texture holds the whole print, so a pixel reads it instead of working out three motifs of a hundred shapes, and the three octaves of noise come out of a field the Vesper’s stucco already has.
 *
 * Its mip chain keeps the print on walls seen from afar or at a slant, where the original fades to a flat brown, and its distances keep the edges crisp up close. Columns are laid out from the middle of each wall, so the print meets its mirror image in every corner. The gold keeps its sheen from the lamps, but no longer sends the whole wall through the screen-space reflections.
 */
export default class TunedDamaskMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Tuned damask',
      envMapIntensity: 0.8,
    })
    const {p, pixel} = wallLayout()
    const die = pixelField('damaskDie', {
      width,
      height,
      anisotropy,
      blank: [255, 0],
    })
    die.wrapS = MirroredRepeatWrapping
    const print = texture(die, vec2(p.x.div(pitch), p.y.div(damaskRepeat.size[1]))).toVar()
    // Up close the edge follows the distance, which bends smoothly between the texels; from a texel per pixel on, the filtered coverage takes over.
    const texel = pitch / width
    const edge = insideBy(print.r.mul(255).sub(128).mul(reach / 127), pixel)
    const gilt = mix(edge, print.g, pixel.smoothstep(texel * 0.7, texel * 1.5)).toVar()
    const grain = pixelField('limeAndLeaf', {
      width: grainSize,
      height: grainSize,
      anisotropy,
      blank: [128, 128, 128, 128],
    })
    const at = p.add(modelPosition.xz)
    const broad = texture(grain, at.mul(vec2(0.19, 0.05))).b
    const tarnish = texture(grain, at.mul(0.37)).b.toVar()
    // Threads 1.1 mm apart, drawn out along the wall.
    const weave = mix(float(0.5), texture(grain, at.mul(vec2(0.31, 7))).a, visibleDetail(pixel, 0.004)).toVar()
    const silk = mix(color(hsl.integer(19, 85, 9.4)), color(hsl.integer(22, 89, 17)), broad.mul(0.35).add(weave.mul(0.25)).add(0.45))
    const gold = color(hsl.integer(71, 61, 44)).mul(tarnish.mul(0.25).add(0.85))
    this.colorNode = mix(silk, gold, gilt)
    this.metalnessNode = gilt.mul(0.1)
    // The screen-space reflections would trace every gilded pixel of the walls, only to mirror the frames hung on them faintly.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
    this.roughnessNode = mix(weave.mul(0.1).add(0.78), tarnish.mul(0.12).add(0.34), gilt)
    // The gold leaf stands a fraction of a millimeter proud of the silk.
    this.normalNode = heightNormal(gilt.mul(0.00025).add(weave.mul(0.00002)).mul(visibleDetail(pixel, 0.004)))
  }
}
