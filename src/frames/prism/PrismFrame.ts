import type {Placement} from '../lib/frameGeometry.ts'
import type {OrnamentPoint, PlanePoint} from '../lib/ornaments.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import PortraitFrame, {frameBack} from '../base/PortraitFrame.ts'
import {assembleFrame, cavityAttribute, corners, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'

const imageDepth = -0.049
const panel = {
  center: 0.064,
  halfWidth: 0.047,
  z: -0.043,
}
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.033)
  .line(0.006, -0.033)
  .line(0.011, -0.027)
  .line(0.015, -0.027)
  .line(0.015, panel.z)
  .line(0.112, panel.z)
  .line(0.112, -0.026)
  .line(0.116, -0.024)
  .line(0.121, -0.024)
  .line(0.132, -0.053)
  .line(0.132, frameBack)
  .line(-0.004, frameBack)
/** A corner-cut octagon normalized to a half width and half height of 1, counterclockwise from the sight edge. */
const outline: ReadonlyArray<PlanePoint> = [[-0.75, -1], [0.75, -1], [1, -0.73], [1, 0.73], [0.75, 1], [-0.75, 1], [-1, 0.73], [-1, -0.73]]
/** One folded lozenge or one miter cap. Finish alternates between the steep cut, the satin bevel and the two polished faces of the ridge. */
function cut(corner: boolean) {
  const positions: Array<number> = []
  const cavities: Array<number> = []
  const face = (a: OrnamentPoint, b: OrnamentPoint, c: OrnamentPoint, cavity: number) => {
    positions.push(...a, ...b, ...c)
    cavities.push(cavity, cavity, cavity)
  }
  const lower = outline.map(([x, y]): OrnamentPoint => [x, y, -0.001])
  const shoulder = outline.map(([x, y]): OrnamentPoint => [x * 0.9, y * 0.92, 0.007])
  const crown = outline.map(([x, y], index): OrnamentPoint => [x * 0.71 + (corner ? 0 : 0.12 * y), y * 0.72, index % 2 === 0 ? 0.014 : 0.011])
  const a: OrnamentPoint = corner ? [0, 0, 0.03] : [-0.34, -0.36, 0.027]
  const b: OrnamentPoint = corner ? a : [0.34, 0.36, 0.024]
  // All feet are embedded in the panel, so no back faces are needed.
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length
    for (const [from, to, cavity] of [[lower, shoulder, 0.72], [shoulder, crown, 0.18]] as const) {
      face(from[i], from[j], to[j], cavity)
      face(from[i], to[j], to[i], cavity)
    }
    const ridge = i >= 2 && i < 6 ? b : a
    face(crown[i], crown[j], ridge, i % 2 === 0 ? -0.72 : -0.32)
    // Close the two folds on either end of the diagonal ridge. Mirroring alternate pieces makes the chevrons.
    if (!corner && (i === 2 || i === 6)) {
      face(crown[i], ridge, i === 2 ? a : b, -0.72)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute(cavityAttribute, new Float32BufferAttribute(cavities, 1))
  return ornament(geometry)
}
/** Fit an odd number of pieces to each member between its two caps. A fixed upper bound leaves the triangle count independent of extreme sizes. */
function runs(x: number, y: number): Array<Placement> {
  return Array.from({length: 4}, (_, member) => {
    const horizontal = member % 2 === 0
    const angle = -member * Math.PI / 2
    const [cos, sin] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))]
    const length = 2 * ((horizontal ? x : y) + panel.center - panel.halfWidth)
    const distance = (horizontal ? y : x) + panel.center
    const count = Math.min(31, 2 * Math.max(0, Math.round((length / 0.106 - 1) / 2)) + 1)
    const spacing = length / count
    return Array.from({length: count}, (_unused, i): Placement => {
      const offset = spacing * (i - (count - 1) / 2)
      const mirror = i % 2 === 0 ? 1 : -1
      return {
        position: [offset * cos - distance * sin, offset * sin + distance * cos, panel.z],
        angle,
        scale: [mirror * (spacing / 2 - 0.0014), panel.halfWidth, 1],
      }
    })
  }).flat()
}

export default class PrismFrame extends PortraitFrame {
  override readonly description = 'A broad band of champagne gold cut into offset facets like a folded ribbon. Polished diagonal ridges alternate along each rail, meeting an eight-facet cap at each miter.'
  override readonly front = panel.z + 0.03
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = '#e7c98e'
  override readonly title = 'Prism-cut gold'

  override createGeometry(width: number, height: number) {
    const x = width / 2
    const y = height / 2
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [0, place(cut(false), runs(x, y))],
      [0, place(cut(true), corners(x, y, panel.center, panel.z, {scale: [panel.halfWidth, panel.halfWidth, 1]}))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      leafColor: [0.94, 0.69, 0.34],
      burnishedReflections: true,
      crackle: false,
      grime: 0.27,
      roughness: {
        burnished: 0.19,
        matte: 0.34,
      },
    })]
  }
}
