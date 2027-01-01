import type {GrainMapping} from 'wood-materials'

/** the axis of a piece its fibers run along: x, y or z */
export type GrainAxis = 0 | 1 | 2

/** The grain of a squared timber, along `axis`. It runs across both its other axes, so neither side face shows it end-on. */
export default function squaredGrain(axis: GrainAxis): GrainMapping {
  const [u, v] = ([0, 1, 2] as const).filter(other => other !== axis)
  return (...point) => [point[axis], point[u] * 0.83 + point[v] * 0.57]
}
