import type {StudioWallId} from '../../src/rooms/studio/finishes.ts'

export const wallStudyModules = {
  zellige: 'ZelligeMaterial',
  'block-marquetry': 'BlockMarquetryMaterial',
  'pressed-tin': 'PressedTinMaterial',
  cyanotype: 'CyanotypeMaterial',
  celadon: 'CeladonMaterial',
  'starburst-marquetry': 'StarburstMarquetryMaterial',
  'pressed-copper': 'PressedCopperMaterial',
  sashiko: 'SashikoMaterial',
  'fluted-oak': 'FlutedOakWallMaterial',
  'indigo-resist': 'IndigoResistWallMaterial',
  'woven-rush': 'WovenRushWallMaterial',
} as const satisfies Partial<Record<StudioWallId, string>>
export const wallStudyIds = Object.keys(wallStudyModules) as Array<keyof typeof wallStudyModules>
