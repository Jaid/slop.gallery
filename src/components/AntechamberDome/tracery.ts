import type Vault from './Vault.ts'

import {turn} from './drawing.ts'
import {bladeCenter, bladeHeight, corner, mural, polar, rise} from './Vault.ts'

/** A wheel of pierced vanes. Each row, from outside in, specifies the radius, the height relative to the rim, how much of a bay to leave open there and the turn in bays. A rib bends the middle of each vane out of the round. */
export default function tracery(vault: Vault, count: number, rows: ReadonlyArray<readonly [radius: number, elevation: number, gap: number, phase: number]>, rib: number, divisions: number) {
  for (let k = 0; k < count; k++) {
    const at = (u: number, row: number) => {
      const [radius, y, gap, phase] = rows[row]
      const angle = -(k + phase + (u - 0.5) * (1 - gap)) * turn / count
      const swell = (1 - Math.abs(2 * u - 1)) * Math.sin(row * Math.PI / (rows.length - 1))
      return polar(angle, radius, rise + y - rib * swell)
    }
    const body = vault.design.blade ? vault.plaster : vault.brass
    body.grid(divisions, rows.length - 1, (i, j) => ({
      p: at(i / divisions, j),
      uv: mural(bladeCenter - 0.5 + i / divisions, corner + bladeHeight * j / (rows.length - 1)),
    }))
    // Return the walls of each pierced opening. Adjacent vanes meet at both tips.
    for (let j = 1; j < rows.length; j++) {
      if (rows[j - 1][2] || rows[j][2]) {
        for (const edge of [0, 1]) {
          vault.brass.grid(1, 1, (i, h) => {
            const p = at(edge, j - 1 + h)
            p.y += i === edge ? 0.04 : 0
            return {p}
          })
        }
      }
    }
  }
}
