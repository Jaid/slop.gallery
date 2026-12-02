import type {studioFloorStudies} from '../../src/rooms/studio/floorStudies.ts'

/** The selected designs and their independent production entry points. */
export const floorStudyModules = {
  treadplate: 'TreadPlateFloorMaterial',
  onyx: 'OnyxFloorMaterial',
  'fan-setts': 'FanSettFloorMaterial',
  'encaustic-rosettes': 'EncausticRosetteFloorMaterial',
  versailles: 'VersaillesFloorMaterial',
  ammonite: 'AmmoniteFloorMaterial',
  copperplate: 'CopperplateFloorMaterial',
  'celadon-zellige': 'CeladonZelligeMaterial',
  'sisal-basketweave': 'SisalBasketweaveMaterial',
  cotto: 'CottoFloorMaterial',
  'encaustic-star': 'EncausticStarFloorMaterial',
  cork: 'CorkFloorMaterial',
  'chevron-oak': 'ChevronOakMaterial',
} as const satisfies Record<keyof typeof studioFloorStudies, string>

export const floorStudyIds = Object.keys(floorStudyModules) as Array<keyof typeof floorStudyModules>
