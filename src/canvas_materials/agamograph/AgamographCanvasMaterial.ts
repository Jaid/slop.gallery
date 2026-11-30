import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, texture, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'

/** width of a pair of folded faces on the flat image plane, in meters */
const pitch = 0.032

/** A pleated picture: one print on the left faces of an accordion fold, a different separation of the same image on the right. */
export default class AgamographCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Accordion print: walk past its paper pleats and a plum-and-apricot key print gives way to the picture in full color.'
  /** rise per meter of run of a folded face */
  readonly slope = 1.15
  override readonly strength = 0.88
  override readonly title = 'Accordion print'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: `the two prints trade places side to side; only one face shows beyond ${Math.round(Math.atan(1 / this.slope) * 180 / Math.PI)}° from head-on`,
      },
      {
        base: 'distance',
        description: `each pixel averages the visible widths of the two faces across as many ${millimeters(pitch * this.scale)} pleats as it spans`,
      },
      {
        base: 'light',
        description: 'the alternating slopes catch the light from opposite sides, like creased satin paper',
      },
      {
        base: 'texture',
        description: 'RGB on the right faces, a three-ink separation by luminance on the left',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {map, position, uvPerMeter, view}: CanvasSurface) {
    // Project the ridge onto the print along the sightline. A back-facing fold is hidden by the one in front of it.
    const split = view.x.div(view.z.max(0.0001)).mul(-0.5 * this.slope).add(0.5).clamp()
    const period = position.x.div(pitch)
    const phase = period.fract()
    const width = period.fwidth().max(0.0001)
    // Integral of a periodic stripe of width split. Differencing it box-filters the interlace, retaining the angle-dependent mix even when neither face is resolved.
    const area = (t: Node<'float'>) => t.floor().mul(split).add(t.fract().min(split))
    const visibleLeft = (span: Node<'float'>) => area(phase.add(span.mul(0.5))).sub(area(phase.sub(span.mul(0.5)))).div(span).clamp()
    const left = visibleLeft(width)
    // A whole slice of each print fits on *each* face, even when it projects to much less than half a pleat. Filter from the continuous UV footprint rather than the jump back to the start of the slice at a crease.
    const pixel = uv().fwidth()
    const face = (start: Node<'float'>, span: Node<'float'>) => {
      const safeSpan = span.max(width).max(0.0001)
      const fraction = phase.sub(start).div(safeSpan).clamp()
      const dx = fraction.sub(phase).mul(pitch * this.scale).mul(uvPerMeter.x).mul(width.smoothstep(0.12, 0.65).oneMinus())
      return texture(map, uv().add(vec2(dx, 0)).clamp()).grad(vec2(pixel.x.div(safeSpan.min(1)), 0), vec2(0, pixel.y)).rgb
    }
    const value = luminance(face(float(0), split)).sqrt()
    const ink = mix(vec3(0.047, 0.012, 0.043), vec3(0.72, 0.25, 0.105), value.smoothstep(0.26, 0.39))
    const keyPrint = mix(ink, vec3(0.98, 0.83, 0.6), value.smoothstep(0.58, 0.72))
    material.colorNode = mix(face(split, split.oneMinus()), keyPrint, left)
    // The ink stops at the crease, but the normal turns continuously around a rounded paper fold.
    material.normalNode = slopeNormal(vec2(visibleLeft(width.max(0.14)).mul(2).sub(1).mul(this.slope), 0))
    material.roughness = 0.83
  }
}
