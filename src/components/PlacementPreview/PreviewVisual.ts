import type {PlacardSize} from '#src/lib/gallery/PlacardRoll.ts'
import type {XrayLook} from '#src/lib/xray/index.ts'
import type {Node} from 'three/webgpu'
import type {WireframeNode} from 'wireframe-mask/three'

import {clamp} from 'math'
import hsl from 'okhsl'
import {float, fwidth, max, mix, sin, smoothstep, uniform, uv} from 'three/tsl'
import {BufferGeometry, Color, Float32BufferAttribute, MeshBasicNodeMaterial} from 'three/webgpu'

export const previewColors = {
  valid: hsl.integer(148, 100, 85.7),
  invalid: hsl.integer(24, 100, 60),
}
export const previewOpacity = (inReach: boolean) => (inReach ? 1 : 0.18)
/** how long the work’s X-ray takes to fade in once it is there, in seconds */
export const xrayFadeIn = 0.25
/** how brightly the work’s X-ray glows over the preview’s image, by what it shows, the lines of a wireframe or a radiograph, which glows all over: both alike, as the preview’s tint keeps a radiograph legible at full light */
export const xrayGlow: Record<XrayLook, number> = {
  wireframe: 1.15,
  radiograph: 1.15,
}

/** A closed ribbon whose U coordinate measures distance around the frame. */
export function previewBorderGeometry(width: number, height: number, thickness = 0.028) {
  const x = width / 2
  const y = height / 2
  const corners = [[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]] as const
  const distances = [0, width, width + height, 2 * width + height, 2 * (width + height)]
  const positions: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []
  for (const [index, [cx, cy]] of corners.entries()) {
    positions.push(cx, cy, 0, cx - Math.sign(cx) * thickness, cy - Math.sign(cy) * thickness, 0)
    uvs.push(distances[index], 0, distances[index], 1)
    if (index >= 4) {
      continue
    }
    const i = index * 2
    indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1)
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export default class PreviewVisual {
  readonly border: BufferGeometry
  readonly borderMaterial: MeshBasicNodeMaterial
  readonly imageMaterial = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  })
  readonly labelBorder: BufferGeometry
  readonly labelBorderMaterial: MeshBasicNodeMaterial
  readonly opacity = uniform(1)
  /** how far the X-ray has faded in, 0 to 1 */
  readonly reveal = uniform(0)
  readonly time = uniform(0)
  readonly tint = uniform(new Color)
  private readonly xray: WireframeNode | null
  /** whether the X-ray is there, from when on it fades in */
  private xrayShown = false

  /**
   * The preview of a `width` × `height` work in a frame reaching `reach` out past its edges, which the border runs 2 cm outside of, and of its placard of the size `label`, which its own border runs round.
   * The work’s `xray` lights its image, see `XrayEngine.node`, fading in once it is there, as brightly as what it shows, its `look`, has it; the preview takes it over and disposes it with itself.
   */
  constructor(width: number, height: number, reach: number, xray: WireframeNode | null, label: PlacardSize, look: XrayLook = 'wireframe') {
    const outerWidth = width + reach * 2 + 0.04
    const outerHeight = height + reach * 2 + 0.04
    this.border = previewBorderGeometry(outerWidth, outerHeight)
    this.labelBorder = previewBorderGeometry(label.width, label.height, 0.012)
    this.borderMaterial = this.createBorderMaterial(outerWidth, outerHeight)
    this.labelBorderMaterial = this.createBorderMaterial(label.width, label.height)
    // Work and placard dimensions vary. Keep every preview on the pipelines load_placement drew.
    const scan = sin(uv().y.mul(uniform(height * 320))).mul(0.025).add(0.975)
    this.xray = xray
    // Whoever made the node tells of a failure; the preview just stays dark then.
    xray?.ready.then(shown => {
      this.xrayShown = shown
    }, () => {})
    const edges: Node<'float'> = xray ? xray.node.r.mul(this.reveal) : float(0)
    this.imageMaterial.colorNode = this.tint.mul(edges.mul(xrayGlow[look]).add(0.025)).mul(scan)
    this.imageMaterial.opacityNode = edges.mul(0.3).add(0.65).mul(this.opacity)
    this.update(false, 0)
  }

  dispose() {
    this.border.dispose()
    this.labelBorder.dispose()
    this.borderMaterial.dispose()
    this.labelBorderMaterial.dispose()
    this.imageMaterial.dispose()
    this.xray?.dispose()
  }

  /** Replay the fade and the marching dashes on pickup without throwing away the mask. */
  reset() {
    this.reveal.value = 0
    this.time.value = 0
  }

  update(fits: boolean, delta: number, inReach = true) {
    this.tint.value.set(fits ? previewColors.valid : previewColors.invalid)
    this.opacity.value = previewOpacity(inReach)
    const step = clamp(delta, 0, 0.06)
    this.time.value = (this.time.value + step) % 1024
    if (this.xrayShown) {
      this.reveal.value = Math.min(1, this.reveal.value + step / xrayFadeIn)
    }
  }

  private createBorderMaterial(width: number, height: number) {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
    // An integer number of dashes closes the loop without a jump at the seam.
    const perimeter = 2 * (width + height)
    const cycles = Math.max(1, Math.round(perimeter / 0.18))
    const phase = uv().x.mul(uniform(cycles / perimeter)).sub(this.time.mul(1.5)).mul(2 * Math.PI)
    const wave = sin(phase)
    const antialias = max(fwidth(phase), 0.015)
    const dash = smoothstep(antialias.negate(), antialias, wave)
    material.colorNode = this.tint.mul(mix(0.1, 1.35, dash))
    material.opacityNode = mix(0.45, 0.98, dash).mul(this.opacity)
    return material
  }
}
