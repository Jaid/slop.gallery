import type {MetalFinish} from './MetalFinish.ts'

/**
 * Lacquered polished gold, like gilding and plated fittings: almost a mirror, with broad patches where the polish has dulled, faint turning rings round vertical axes, like on lathe-turned posts, and a thin clear lacquer on top for a crisp white glint.
 *
 * Measured pure gold reflects about (1, 0.77, 0.34); this is a touch deeper, like 18–22 karat gold, which keeps dim reflections amber instead of khaki.
 */
export const gold = {
  title: 'Lacquered gold',
  color: [1, 0.7, 0.26],
  roughness: 0.14,
  reflections: 0.45,
  wear: {
    amount: 0.55,
    color: [0.8, 0.5, 0.16],
    roughness: 0.25,
    scale: 1.9,
  },
  grain: {
    depth: 0,
    frequency: [6, 260, 6],
    roughness: 0.04,
  },
  lacquer: {
    amount: 0.25,
    roughness: 0.035,
  },
} as const satisfies MetalFinish

/** Satin stainless steel, faintly cool, brushed along y and a little unevenly polished. */
export const steel = {
  title: 'Satin stainless steel',
  color: [0.56, 0.59, 0.62],
  roughness: 0.23,
  wear: {
    amount: 0.5,
    color: [0.52, 0.55, 0.58],
    roughness: 0.12,
    scale: 3.5,
  },
  grain: {
    depth: 0.000008,
    frequency: [420, 3, 420],
    roughness: 0.025,
  },
} as const satisfies MetalFinish

/** Polished brass, deeper and browner than gold, rubbed a little dull in places. */
export const brass = {
  title: 'Polished brass',
  color: 0xBE_93_4C,
  roughness: 0.24,
  reflections: 0.45,
  wear: {
    amount: 0.4,
    color: 0x9A_74_3A,
    roughness: 0.2,
    scale: 2.5,
  },
} as const satisfies MetalFinish

/** Antique hammered brass under a rubbed polish, with soft clouds and freckles of green verdigris. */
export const antiqueBrass = {
  title: 'Hammered antique brass',
  color: 0xBE_93_4C,
  roughness: 0.23,
  reflections: 0.45,
  hammer: {
    depth: 0.00035,
    roughness: 0.1,
    scale: 95,
  },
  patina: {
    color: 0x3D_5C_4D,
    coverage: 0.2,
    freckles: 0.2,
    metalness: 0.2,
    opacity: 0.65,
    roughness: 0.63,
    scale: 7,
    softness: 0.12,
  },
} as const satisfies MetalFinish

/** Hand-rubbed architectural bronze: warm satin metal with a soft, darker patina wherever hands never polish it. */
export const bronze = {
  title: 'Hand-rubbed bronze',
  color: 0xCA_A5_6B,
  roughness: 0.26,
  patina: {
    color: 0x85_63_39,
    coverage: 0.31,
    metalness: 1,
    opacity: 0.7,
    roughness: 0.42,
    scale: 7,
    softness: 0.2,
  },
  grain: {
    depth: 0,
    frequency: [90, 90, 90],
    roughness: 0.03,
  },
} as const satisfies MetalFinish

/** Cast gunmetal, like an antique crystal ball stand: dark bluish gray, rubbed brighter in places, with the faint grain of its casting. */
export const gunmetal = {
  title: 'Cast gunmetal',
  color: 0x1B_1E_23,
  roughness: 0.44,
  reflections: 1,
  patina: {
    color: 0x3F_44_4C,
    coverage: 0.28,
    metalness: 1,
    opacity: 0.7,
    roughness: 0.34,
    scale: 9,
    softness: 0.25,
  },
  grain: {
    depth: 0.00008,
    frequency: [260, 260, 260],
    roughness: 0.015,
  },
} as const satisfies MetalFinish

/** Hand-forged steel, dulled by age: ragged clouds and freckles of dark patina over a metal that was polished once, with the faint dents of the hammer. */
export const forgedSteel = {
  title: 'Forged steel',
  color: [0.5, 0.53, 0.56],
  roughness: 0.3,
  reflections: 0.55,
  patina: {
    color: 0x3A_3D_40,
    coverage: 0.34,
    freckles: 0.5,
    metalness: 1,
    opacity: 0.6,
    roughness: 0.8,
    scale: 26,
    softness: 0.09,
  },
  grain: {
    depth: 0.00012,
    frequency: [55, 55, 55],
    roughness: 0,
  },
} as const satisfies MetalFinish

/** Blackened, hand-forged iron: dark satin metal under its scale, with a faint rusty bloom and hammer dimples. */
export const wroughtIron = {
  title: 'Blackened wrought iron',
  color: 0x25_22_20,
  metalness: 0.75,
  roughness: 0.45,
  reflections: 0.6,
  patina: {
    color: 0x4A_2D_1C,
    coverage: 0.17,
    metalness: 0.4,
    opacity: 0.5,
    roughness: 0.7,
    scale: 6,
    softness: 0.2,
  },
  grain: {
    depth: 0.0004,
    frequency: [120, 120, 120],
    roughness: 0.04,
  },
} as const satisfies MetalFinish
