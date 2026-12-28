import {smoothstep} from 'math'

import {bell} from '../places.ts'
import Sheet from '../Sheet.ts'

const {max, PI, sin} = Math

/** The same sheet with a stitched hem and fine creases, which vanish where the cloth has turned to paper. */
export default class extends Sheet {
  protected override relief(isSimple: boolean, row: number, fromHem: number, station: number) {
    if (isSimple) {
      return 0
    }
    const cloth = smoothstep(8, 13, row) * smoothstep(0.5, 1.2, fromHem)
    const creases = 0.0016 * sin(2.6 * station + 1.9 * sin(0.8 * row + 0.21 * station)) + 0.0011 * sin(4.3 * station - 1.2 * row + 2 * sin(0.17 * station))
    const seam = 0.0014 * smoothstep(0.44, 0.38, fromHem) - 0.0022 * bell(fromHem - 0.46, 0.07)
    const stitches = -0.0013 * bell(fromHem - 0.33, 0.06) * max(0, sin(2 * PI * 1.25 * station))
    return cloth * creases + seam + stitches
  }
}
