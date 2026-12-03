import {sheet} from '../lib/ornaments.ts'

/** Columns and rows of the base swag mesh, including two rows set into its bed. */
const swagColumns = 16
const swagRows = 2
const pateraColumns = 32
const rings = [
  [0, 0.0086],
  [0.0045, 0.008],
  [0.008, 0.0038],
  [0.016, 0.0058],
  [0.02, 0.0032],
  [0.02, -0.0007],
] as const
const pateraRows = rings.length - 1
export const basePateraTriangles = pateraColumns * pateraRows * 2
export const baseSwagTriangles = swagColumns * (swagRows + 2) * 2

/** A fluted patera, with eight radiating petals around a raised button. The edge sinks into the blue ground. */
export function patera(detail: number) {
  const columns = pateraColumns * detail
  return sheet(columns, pateraRows * detail, (column, row) => {
    const t = column / columns
    const angle = t * Math.PI * 2
    const petal = Math.cos(t * Math.PI * 16) * 0.5 + 0.5
    const i = row / detail
    const start = rings[Math.floor(i)]
    const end = rings[Math.min(Math.floor(i) + 1, pateraRows)]
    const f = i % 1
    const r = start[0] + (end[0] - start[0]) * f
    const z = start[1] + (end[1] - start[1]) * f
    const outer = Math.max(0, Math.min(1, (r - 0.008) / 0.01))
    const radius = r * (1 - 0.1 * (1 - petal) * outer)
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, z - outer * (1 - petal) * 0.0025]
  }, {
    pole: true,
    wrap: true,
    kind: 1,
  })
}

/** A span of overlapping husks, with a round fold catching the light on every shell. Its x is scaled to its place along the frieze. */
export function swag(detail: number) {
  const along = swagColumns * detail
  const across = swagRows * detail
  return sheet(along, across + 2, (column, row) => {
    const u = column / along
    const v = Math.max(-1, Math.min(1, (row - 1) / across * 2 - 1))
    const side = u * 2 - 1
    const husk = (1 - Math.abs(side)) * 4 % 1
    const width = 0.0065 * (0.35 + 0.65 * Math.sin(husk * Math.PI) ** 0.6)
    const y = 0.074 - (1 - side * side) * 0.028 + width * v
    const foot = row === 0 || row === across + 2 || column === 0 || column === along
    const rise = Math.max(0, 1 - v * v) * (0.0014 + 0.0023 * Math.sin(husk * Math.PI) ** 0.75)
    return [u - 0.5, y, foot ? -0.0008 : 0.0006 + rise]
  }, {kind: 2})
}

