import type {MetalFinish, MetalGraph, MetalMaterialOptions} from 'metal-materials'
import type {Side} from 'three/webgpu'

import MetalMaterial, {finishes} from 'metal-materials'

import MaterialOutputsNode from '../rendering/MaterialOutputsNode.ts'
import {lightIndoors} from './lights/index.ts'
import {studioEnvironment} from './studio.ts'

/** A metal’s finish in the gallery, and how strongly it mirrors the studio all of them reflect. */
export type GalleryMetalFinish = MetalFinish & {
  /** how strongly it reflects the gallery’s studio (see `studioEnvironment`), 0.5 by default */
  reflections?: number
}

const {bronze} = finishes
const brass = {
  ...finishes.brass,
  reflections: 0.45,
}
const forgedSteel = {
  ...finishes.forgedSteel,
  reflections: 0.55,
}
const gold = {
  ...finishes.gold,
  reflections: 0.45,
}
const wroughtIron = {
  ...finishes.wroughtIron,
  reflections: 0.6,
}

/** The finishes the gallery’s metals wear: the package’s, and the variants of them some of its pieces need. */
export const metalFinishes = {
  ...finishes,
  antiqueBrass: {
    ...finishes.antiqueBrass,
    reflections: 0.45,
  },
  brass,
  forgedSteel,
  gold,
  gunmetal: {
    ...finishes.gunmetal,
    reflections: 1,
  },
  wroughtIron,
  /** the dark bronze of the bands round Moonfall’s meteorite, mottled by a darker patina, see `ArmillaryRingMaterial` */
  armillaryBronze: {
    ...bronze,
    title: 'Armillary bronze',
    color: 0x49_39_27,
    roughness: 0.34,
    reflections: 0.6,
    patina: {
      color: 0x2D_2C_27,
      coverage: 0.5,
      metalness: 1,
      roughness: 0.5,
      scale: 11,
      softness: 0.3,
    },
    grain: undefined,
  },
  /** the knight’s steel, kept up better than the hatchet’s: only a few clouds of patina */
  armorSteel: {
    ...forgedSteel,
    title: 'Polished forged steel',
    patina: {
      ...forgedSteel.patina,
      coverage: 0.08,
      freckles: 0.15,
    },
  },
  /** bronze glazing bars darkened by a century of weather to a brown patina, rubbed back to the metal in places: the Lobby vault’s, the Salon lantern’s and the Vesper’s */
  glazingBronze: {
    ...bronze,
    title: 'Patinated bronze',
    roughness: 0.32,
    patina: {
      color: 0x5B_4A_35,
      coverage: 0.8,
      freckles: 0.1,
      metalness: 0.55,
      opacity: 0.9,
      roughness: 0.55,
      scale: 2.5,
      softness: 0.15,
    },
  },
  /** sheet copper gone green on a roof, with a few brown runs left: the dome’s over the Salon, which rises outside the glass of the Lobby’s vault */
  roofCopper: {
    title: 'Weathered copper',
    color: 0x8A_5A_3C,
    roughness: 0.5,
    patina: {
      color: 0x7F_A8_95,
      coverage: 0.88,
      metalness: 0,
      opacity: 0.95,
      roughness: 0.82,
      scale: 1.3,
      softness: 0.35,
    },
  },
  /** brass brushed to a satin along x, for engraved plates: the floor they face mirrors in it only as a soft glow behind the lettering */
  engravedBrass: {
    ...brass,
    title: 'Engraved brass',
    roughness: 0.38,
    grain: {
      depth: 0,
      frequency: [20, 1500, 20],
      roughness: 0.06,
    },
  },
  /** the gold of switch plates, engine-turned by `GuillocheGoldMaterial` */
  guillocheGold: {
    ...gold,
    title: 'Guilloché gold',
  },
  /** nickel-iron as it shows where a meteorite is cut and polished, bright and faintly cool, which the meteorites etch and crust over, see `MeteoriteMaterial` */
  meteoricIron: {
    title: 'Meteoric iron',
    color: 0xC9_CD_CF,
    roughness: 0.32,
    reflections: 0.8,
    grain: {
      depth: 0,
      frequency: [400, 400, 400],
      roughness: 0.04,
    },
  },
  /** the painted green-black iron of the Lobby balcony’s fanlights, which the paint keeps from rusting */
  balconyIron: {
    ...wroughtIron,
    title: 'Green-black wrought iron',
    color: 0x2A_37_32,
    metalness: 0.6,
    roughness: 0.42,
    patina: undefined,
  },
  /**
   * Brass for thin floor inlays and small fittings, not wholly metal: seen edge-on across a room, a 3 cm strip would mostly mirror the dim lower half of its environment and read as a black joint; a little diffuse brass keeps it golden under the room’s own lamps.
   */
  inlayBrass: {
    ...brass,
    title: 'Inlaid brass',
    color: 0xDD_B6_66,
    metalness: 0.75,
    reflections: 0.8,
  },
  /** the iron of every iron table’s frame: more scale than bare metal and a shade lighter than the alchemy machine’s chest, so its thin bars take the room’s light and keep their shape instead of reading as flat black */
  tableIron: {
    ...wroughtIron,
    title: 'Blackened table iron',
    color: 0x4B_48_44,
    metalness: 0.35,
    patina: {
      ...wroughtIron.patina,
      color: 0x5E_3D_29,
    },
  },
} as const satisfies Record<string, GalleryMetalFinish>

/** What a metal of the finish reflects, for materials built on the shared metal: the gallery’s studio, as strongly as the finish tells. */
export const inStudio = ({reflections = 0.5}: GalleryMetalFinish) => ({
  environment: studioEnvironment,
  environmentIntensity: reflections,
})

const outputs = new WeakMap<MetalGraph, MaterialOutputsNode>

/**
 * Hands a metal the gallery’s weight for its screen-space reflections, returning it: its reflectance where it is metal, so a dark metal doesn’t mirror its surroundings as brightly as gold. Every metal of a graph shares the one node, so they keep sharing their builds.
 */
export function withMetalOutputs<T extends MetalMaterial>(material: T) {
  let node = outputs.get(material.graph)
  if (!node) {
    node = new MaterialOutputsNode({metalrough: material.graph.metalrough})
    outputs.set(material.graph, node)
  }
  material.mrtNode = node
  return material
}

/**
 * A new metal of the finish, reflecting the gallery’s studio, for its caller to own and dispose. It still shares its shader with every other metal: creating one compiles nothing new.
 *
 * `indoors` lets it ignore the gallery’s sun, like the materials of an enclosed space (see `lightIndoors`).
 */
export function createMetal(finish: GalleryMetalFinish, {indoors = false, side, ...options}: Omit<MetalMaterialOptions, 'environment' | 'environmentIntensity'> & {
  indoors?: boolean
  side?: Side
} = {}) {
  const material = withMetalOutputs(new MetalMaterial(finish, {
    ...inStudio(finish),
    ...options,
  }))
  if (side !== undefined) {
    material.side = side
  }
  return indoors ? lightIndoors(material) : material
}

const shared = new Map<GalleryMetalFinish, MetalMaterial>
const sharedIndoors = new Map<GalleryMetalFinish, MetalMaterial>

/** The page’s one material of the finish, for every mesh wearing it in the sun’s reach. It lives as long as the page: borrow it, never dispose it. */
export default function metal(finish: GalleryMetalFinish) {
  return shared.getOrInsertComputed(finish, createMetal)
}

/** The page’s one material of the finish for enclosed spaces, which ignores the gallery’s sun (see `lightIndoors`). It lives as long as the page: borrow it, never dispose it. */
export function indoorMetal(finish: GalleryMetalFinish) {
  return sharedIndoors.getOrInsertComputed(finish, key => createMetal(key, {indoors: true}))
}
