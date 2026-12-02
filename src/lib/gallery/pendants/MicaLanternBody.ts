import {BoxGeometry, LatheGeometry, Vector2} from 'three/webgpu'

import PendantBody from './base/PendantBody.ts'

const sides = 6
const glassRadius = 0.106
const phase = Math.PI / sides
const turn = Math.PI * 2
const profile = (outline: ReadonlyArray<readonly [number, number]>) => {
  const geometry = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), sides)
  return geometry.rotateY(phase)
}

/** A six-sided lantern with amber mica in a folded metal cage. */
export default class MicaLanternBody extends PendantBody {
  readonly bottom = -0.216
  readonly hook = 0.292
  readonly id = 'mica-lantern'
  readonly radius = 0.137

  frame() {
    const hood = profile([[0, 0.097], [0.117, 0.097], [this.radius, 0.108], [this.radius, 0.121], [0.107, 0.135], [0.059, 0.204], [0.032, 0.211], [0.025, 0.237], [0.015, 0.252], [0.014, 0.299], [0, 0.299]])
    const foot = profile([[0, this.bottom], [0.037, this.bottom], [0.048, -0.201], [0.045, -0.185], [0.115, -0.149], [0.129, -0.142], [0.129, -0.129], [0.112, -0.118], [0, -0.118]])
    const posts = Array.from({length: sides}, (_, i) => {
      const angle = phase + i * turn / sides
      const post = new BoxGeometry(0.012, 0.246, 0.014)
      return post.rotateY(angle).translate(Math.sin(angle) * glassRadius, -0.01, Math.cos(angle) * glassRadius)
    })
    return [hood, foot, ...posts]
  }

  glow() {
    // Slightly barrel the facets. The profiles end inside the two metal caps.
    return [profile([[glassRadius - 0.002, -0.131], [glassRadius, -0.086], [glassRadius, 0.061], [glassRadius - 0.002, 0.113]])]
  }
}
