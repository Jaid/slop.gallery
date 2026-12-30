import WoodMaterial from 'wood-materials'

import ArchitecturalPlasterMaterial from '#src/lib/materials/ArchitecturalPlasterMaterial.ts'
import {woodFinishes} from '#src/lib/materials/woods.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

/** Pale celadon plaster, so the daylight from the glass carries across the ceiling down to the green walls. */
export const celadon = () => new ArchitecturalPlasterMaterial({
  baseColor: 0xCA_E0_D5,
  heavy: isHeavy,
  roughness: 0.8,
})

/** The gallery’s joinery walnut, a shade redder and cut finer for the arches. */
export function walnut() {
  const {timber} = woodFinishes.joinery
  return new WoodMaterial({
    ...woodFinishes.joinery,
    scale: 0.67,
    timber: {
      ...timber,
      color: timber.color.with({
        dark: 0x4C_2B_21,
        light: 0x98_59_3A,
      }),
    },
  })
}
