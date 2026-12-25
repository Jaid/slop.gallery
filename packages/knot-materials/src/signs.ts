import type {KnotExhibit} from './exhibition.ts'
import type {Vec3} from './types.ts'

import {degreesToRadians} from 'math'

export type SignPart = {
  position: Vec3
  rotation?: Vec3
  size: Vec3
}

export type SignRoundPart = {
  height: number
  mass: number
  /** both ends are buried in neighboring parts, so caps would never be visible */
  openEnded?: boolean
  position: Vec3
  radius: number
  rotation?: Vec3
}

export const knotSign = {
  width: 0.85,
  height: 0.85 * 2 / 3,
  elevation: 0.8,
  thickness: 0.018,
  plateMass: 0.8,
  tilt: degreesToRadians(-38),
  sideOffset: -1.15,
  inwardRotation: -Math.PI / 8,
  frontOffset: 0.7,
}

// The stand origin is the plaque's center; only the plaque tilts, not the stem.
export const knotSignParts: Array<SignPart> = [
  {
    position: [0, Math.sin(knotSign.tilt) * knotSign.thickness / 2, -Math.cos(knotSign.tilt) * knotSign.thickness / 2],
    rotation: [knotSign.tilt, 0, 0],
    size: [knotSign.width + 0.024, knotSign.height + 0.024, knotSign.thickness],
  },
]

export const knotSignRoundParts: Array<SignRoundPart> = [
  {
    position: [0, -knotSign.elevation / 2, -0.03] as Vec3,
    radius: 0.018,
    mass: 0.2,
    height: knotSign.elevation,
    openEnded: true,
  },
  {
    position: [0, -knotSign.elevation + 0.014, -0.03] as Vec3,
    radius: 0.2,
    mass: 2.5,
    height: 0.028,
  },
  // A short sleeve makes the slender stem terminate deliberately instead of
  // disappearing into the plaque at a single point.
  {
    position: [0, -0.085, -0.03],
    radius: 0.036,
    mass: 0.06,
    height: 0.08,
  },
  // Round mounting boss, flush against the rear of the tilted plaque.
  {
    position: [0, Math.sin(knotSign.tilt) * (knotSign.thickness + 0.02), -Math.cos(knotSign.tilt) * (knotSign.thickness + 0.02)],
    rotation: [Math.PI / 2 + knotSign.tilt, 0, 0],
    radius: 0.07,
    mass: 0.08,
    height: 0.04,
  },
]

export function knotSignPosition(exhibit: Pick<KnotExhibit, 'position' | 'rotation'>): Vec3 {
  const sine = Math.sin(exhibit.rotation)
  const cosine = Math.cos(exhibit.rotation)
  return [exhibit.position[0] + cosine * knotSign.sideOffset + sine * knotSign.frontOffset, knotSign.elevation, exhibit.position[2] - sine * knotSign.sideOffset + cosine * knotSign.frontOffset]
}

export function billboardParts(width: number, height: number, panelCenterY = 0): Array<SignPart> {
  const legX = width * 0.34
  const top = panelCenterY + height / 2
  const legHeight = 1.5 + top
  const braceHeight = Math.min(height * 0.65, 1.2)
  const braceWidth = legX * 2
  return [
    {
      position: [0, panelCenterY, -0.025],
      size: [width, height, 0.05],
    },
    ...[-legX, legX].flatMap(x => [
      {
        position: [x, top - legHeight / 2, -0.13] as Vec3,
        size: [0.12, legHeight, 0.16] as Vec3,
      },
      {
        position: [x, -1.44, -0.13] as Vec3,
        size: [0.2, 0.12, 0.85] as Vec3,
      },
    ]),
    ...[-1, 1].map(direction => ({
      position: [0, panelCenterY, -0.25] as Vec3,
      rotation: [0, 0, direction * Math.atan2(braceHeight, braceWidth)] as Vec3,
      size: [Math.hypot(braceWidth, braceHeight), 0.09, 0.08] as Vec3,
    })),
  ]
}

export const knotSignId = (id: string) => `prop-knot-sign-${id}`
