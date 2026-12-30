import type {Design} from '../Vault.ts'

import {float, uv, vec2} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import tracery from '../tracery.ts'
import {height, margin, paper, rise, span} from '../Vault.ts'
import glass from './glass.ts'
import {blade, ceiling, vault} from './painting.ts'

/** how high the glass starts above the springing, just high enough that the midday sun clears the Hallway’s roof behind the dome, and how high it reaches, in meters along the shell */
const [foot, tip] = [0.66, 2.71]

export default {
  title: 'The faience garden',
  steps: 12,
  lights: 12,
  gloss: 0.61,
  // The pillowed glaze thins and sinks around the grout. Stop before the strip for the corner and the pierced cupola.
  relief() {
    const p = uv().mul(vec2(span, paper)).sub(vec2(0, margin))
    const tile = p.mul(vec2(3, 1 / 0.3)).fract().sub(0.5).abs()
    const shoulder = tile.x.max(tile.y).smoothstep(0.36, 0.5)
    return shoulder.mul(-0.0038).mul(float(p.y.lessThan(height))).mul(visibleDetail(p.fwidth().length(), 0.073))
  },
  blade,
  ceiling,
  glass,
  vault,
  form(x, y) {
    const arch = (1 + Math.cos(x * Math.PI)) / 2
    return [0, 0.143 * arch ** 2 * Math.sin(y / height * Math.PI)]
  },
  build(dome) {
    dome.band(0, 0.346, 3)
    dome.windows({
      center: (foot + tip) / 2,
      radii: [0.45, (tip - foot) / 2],
      opening(u, v) {
        const top = tip - 0.56 * Math.abs(u) ** 1.46
        return [u * 0.45, foot + (v + 1) / 2 * (top - foot)]
      },
      start: 0.346,
      end: 3.04,
      rows: 5,
      casing: [[1.053, 0.028], [1.014, 0.082], [0.962, 0.066]],
    })
    dome.band(3.04, height, 8)
    dome.spring([[3.85, -0.172], [3.816, -0.23], [3.747, -0.231], [3.717, -0.202], [3.69, -0.175], [3.69, -0.14], [3.733, -0.123], [3.747, 0.028], [3.77, 0.071]])
    dome.collar([[1.79, rise - 0.156], [1.734, rise - 0.168], [1.65, rise - 0.101], [1.6, rise - 0.017], [1.62, rise + 0.02]])
    tracery(dome, 12, [
      [1.678, -0.056, 0, 0],
      [1.531, -0.094, 0, 0],
      [1.428, -0.12, 0.08, 0],
      [1.326, -0.103, 0.176, 0],
      [1.209, -0.072, 0.206, 0],
      [1.103, 0.013, 0.287, 0],
      [0.99, 0.106, 0.307, 0],
      [0.912, 0.165, 0.265, 0],
      [0.861, 0.196, 0, 0],
      [0.714, 0.238, 0, 0],
      [0.55, 0.25, 0, 0],
    ], 0.109, 12)
    dome.brass.turn([[0.743, rise + 0.259], [0.707, rise + 0.19], [0.669, rise + 0.135], [0.596, rise + 0.154], [0.534, rise + 0.207], [0.46, rise + 0.209], [0.44, rise + 0.239], [0.443, rise + 0.31]], 96)
  },
} satisfies Design
