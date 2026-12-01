import corridor, {soundingArches, soundingPitch} from '#src/lib/gallery/corridor.ts'
import {lodgeWindow} from '#src/lib/gallery/lodge.ts'

/** Width to the finished tile face: the existing observation window shares this plane. The vault springs just above its lintel. */
export const radius = lodgeWindow.tunnelX - corridor.center[0]
export const spring = lodgeWindow.top + lodgeWindow.lining - corridor.floorY + 0.04
export const plateWidth = soundingPitch * 0.76
export const plateHeight = plateWidth * 330 / 1536
export const faceY = 1.57
export const dialRadius = 0.58

/** The order is also the row order in the plate and instrument atlases, north (the shallows) to south (the abyss). */
export const soundings = ([
  ['I', 'Leafy seadragon', 8],
  ['II', 'Spotted eagle ray', 55],
  ['III', 'Chambered nautilus', 220],
  ['IV', 'Giant squid', 650],
  ['V', 'Jelly drift', 1200],
  ['VI', 'Anglerfish', 2400],
] as const).map(([number, species, depth], i) => ({
  number,
  species,
  depth,
  z: soundingArches[i] + soundingPitch / 2,
  // First plate on the west, across from the real Lodge window. The instruments switch sides with the plates.
  side: i % 2 ? 1 : -1,
}))
