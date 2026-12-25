import type {Vec3} from './gallery/types.ts'

import {radiansToDegrees} from 'math'

/** The live camera values projected onto the map’s world x/z plane. */
export type MinimapPose = {
  direction: Vec3
  position: Vec3
}

export const minimapHeading = ([x, , z]: Vec3) => radiansToDegrees(Math.atan2(x, -z))
export const playerTransform = ({position: [x, , z], direction}: MinimapPose) => `translate(${x} ${z}) rotate(${minimapHeading(direction)})`
