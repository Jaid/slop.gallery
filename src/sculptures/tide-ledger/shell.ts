import {MathUtils, Vector3} from 'three/webgpu'

/** The final cut falls partway through the living chamber, before another dividing wall grows. */
const chambers = 13
const mouth = chambers - 1 + 2 / 3
const across = 24
const halfWall = 1 / 6 // fraction of a chamber on either side of a septum
const sole = -1.23
const yaw = 0.24
const {cos, exp, PI, sin} = Math
const {lerp, smoothstep} = MathUtils

export type Shell = ReturnType<typeof carveShell>
type SectionPoint = {
  back: Vector3
  /** the crest of the rolled edge, only on the cut perimeter */
  crest?: Vector3
  front: Vector3
}

export function carveShell() {
  // Spend the samples on the large chambers at eye level, not the tiny ones in the curl.
  const rows: Array<Array<SectionPoint>> = []
  const walls: Array<{
    end: number
    start: number
    tier: number
  }> = []
  let previousHalfWall = 0
  for (let cell = 0; cell < chambers; cell++) {
    const span = Math.min(1, mouth - cell)
    const tier = Number(cell >= 5) + Number(cell >= 9)
    const steps = [12, 18, 36][tier]
    const start = rows.length
    walls.push({
      start: start - previousHalfWall,
      end: start + steps * halfWall,
      tier,
    })
    previousHalfWall = steps * halfWall
    for (let i = 0; i < Math.round(steps * span); i++) {
      rows.push(Array.from({length: across + 1}, (_, j) => section(cell + i / steps, j / across)))
    }
  }
  rows.push(Array.from({length: across + 1}, (_, j) => section(mouth, j / across)))
  return {
    edge: rolledEdge(rows),
    rows,
    walls,
  }
}

/** s counts chambers from the seed; u crosses a chamber from the inner spiral rail to the outer keel. Both faces are in socket-local meters. */
function section(s: number, u: number): SectionPoint {
  const arch = sin(PI * u)
  const v = (1 - cos(PI * u)) / 2
  const lipTurn = smoothstep(s, mouth - 1.1, mouth)
  const bow = smoothstep(s, 0, 1) * (0.33 * sin(PI * v) - 0.34 * v) + 0.18 * v * lipTurn
  const angle = 1.16 + 0.765 * (s - mouth + bow)
  const size = 2.1 * exp(0.19 * (angle - 1.16))
  // Each septum leaves a strong growth rib on the back, with a shallower one between. The cut crosses them; they don’t run along the rim.
  const rib = ((1 + cos(4 * PI * s + 0.8 * sin(PI * v))) / 2) ** 2 * (0.73 + 0.27 * cos(2 * PI * s))
  const taper = 0.17 + 0.83 * smoothstep(s, 0, 0.9)
  const inner = size * (0.405 + 0.05 * (1 - taper))
  const outer = lerp(inner, size * (1 + 0.011 * rib), taper)
  const rise = 1.12 * sin(angle)
  const limit = rise < 0 ? sole / rise : Infinity
  // The convex flank thickens under the belly. Saw only that stone off level to form the heel; the inside of each chamber stays whole.
  const flank = 1 - smoothstep(Math.abs(angle + 1.38), 0.42, 1.08)
  const width = Math.min(limit, outer) - inner
  const backRadius = Math.min(limit, lerp(inner, outer, v) + size * 0.12 * flank * arch * v)
  const rim = 0.075 + 0.025 * lipTurn
  const frontRadius = inner + width * lerp(rim, 1 - rim, v)
  // Each septum curves back toward the keel and rises continuously from the bed, rather than a fin intersecting it. At the mouth the keel rolls forward, exposing the last tide marks inside the cup.
  const septum = Math.min(chambers - 1, Math.round(s))
  const hollow = smoothstep(Math.abs(s - septum), 0.018, halfWall)
  const cut = size * (0.09 * cos(angle + 0.4) + 0.48 * (v - 0.5) * lipTurn) - 0.12 * rise * frontRadius
  const depth = size * taper * arch
  const front = cut - depth * (0.017 + hollow * (0.43 - 0.048 * lipTurn * rib))
  const back = cut - depth * (0.55 + 0.14 * flank + 0.085 * rib)
  const point = (radius: number, depthAtPoint: number) => {
    const x = radius * cos(angle) - 0.29
    const z = depthAtPoint + 0.28
    return new Vector3(cos(yaw) * x + sin(yaw) * z, radius === limit ? 0 : radius * rise - sole, cos(yaw) * z - sin(yaw) * x)
  }
  return {
    back: point(backRadius, back),
    front: point(frontRadius, front),
  }
}
/** A half-round joins the inside back to the outside along the entire border of the cut. It rolls over the open lip, not across it. */
function rolledEdge(rows: Array<Array<SectionPoint>>) {
  const last = rows.length - 1
  const edge: Array<[number, number]> = []
  for (let i = 0; i < last; i++) {
    edge.push([i, 0])
  }
  for (let j = 0; j < across; j++) {
    edge.push([last, j])
  }
  for (let i = last; i > 0; i--) {
    edge.push([i, across])
  }
  for (let j = across; j > 0; j--) {
    edge.push([0, j])
  }
  const centers = edge.map(([i, j]) => rows[i][j].back.clone().lerp(rows[i][j].front, 0.5))
  return edge.map(([i, j], k) => {
    const p = rows[i][j]
    const tangent = centers[(k + 1) % edge.length].clone().sub(centers.at(k - 1)!)
    const halfRound = p.front.clone().sub(p.back).cross(tangent).setLength(p.back.distanceTo(p.front) / 2)
    p.crest = centers[k].clone().add(halfRound)
    return {
      i,
      j,
      halfRound,
    }
  })
}
