import {Box3, BufferAttribute, BufferGeometry, MathUtils, Quaternion, Vector3} from 'three/webgpu'

const chambers = 15
const steps = 16 // along one chamber
const pitch = 0.59 // radians per chamber
const mouth = chambers + 1.25 // the last chamber opens all the way out to the lip
const sides = 24 // from one lip across the flank to the other
const roll = 3 // sides rounding off either lip
const rimSteps = 4 // steps turning the ends of the whorl under
const whorlAngle = (t: number) => 0.25 + (t - mouth) * pitch

type Pair = {
  back: Vector3
  face: Vector3
}
type Station = Array<Pair>
type Hull = {
  points: Float32Array
  share: number
}

/** Cut one flank away from a growing ram’s horn shell. Scallop the cut down to the skin between the septa; the uncut back still bears the raised growth lines. */
function section(t: number): Station {
  // Put more rows on the narrow crests than on the broad chamber floors.
  t -= 0.8 * Math.sin(4 * Math.PI * t) / (4 * Math.PI)
  const angle = whorlAngle(t)
  const radius = 1.47 * Math.exp(0.225 * (t - mouth) * pitch)
  const flare = MathUtils.smoothstep(t, chambers, mouth)
  const rib = Math.cos(Math.PI * t) ** 10
  const septum = t < chambers + 0.5 ? Math.cos(Math.PI * t) ** 16 : 0
  const width = radius * (0.48 + 0.055 * flare)
  const depth = radius * (0.83 + 0.14 * flare)
  const keel = MathUtils.smoothstep(-Math.sin(angle), 0.6, 0.95)
  const point = (across: number, z: number) => {
    // Bow the sutures forward in the middle, then draw the outer lip up like the prow of a boat.
    const theta = angle + 0.16 * across + 0.27 * (1 - across ** 2) + 0.12 * flare * across
    const r = radius + width * across
    return new Vector3(r * Math.cos(theta), 1.38 * r * Math.sin(theta), z + radius * (0.08 * across + 0.2 * flare))
  }
  return Array.from({length: sides + 1}, (_, j) => {
    const u = Math.PI * MathUtils.clamp((j - roll) / (sides - 2 * roll), 0, 1)
    const across = Math.cos(u)
    const belly = Math.sin(u)
    const wall = 0.13 + 0.24 * keel * Math.max(0, across) // leave more meat in the keel for the sawn sole
    const rim = Math.min(j, sides - j)
    if (rim < roll) {
      // A half-round bead joins the outside to the scoop, without a sharp turn or a zero-thickness edge.
      const a = Math.PI / 2 * rim / roll
      const mid = across * (1 - wall / 2)
      const half = across * wall / 2 * Math.sin(a)
      const z = width * wall / 2 * Math.cos(a)
      const back = point(mid + half, z)
      return {
        back,
        face: rim ? point(mid - half, z) : back,
      }
    }
    // Each rib forks as it crosses the uncut back: one broad trunk on the inner flank, two crests at the keel. In the mouth, a faint echo of the ribs shows through on the spoon of the cut.
    const fork = 0.47 * MathUtils.smoothstep(across, -0.8, 0.6)
    const growth = rib + 0.65 * Math.cos(Math.PI * (t - fork)) ** 8
    const back = point(across * (1 + 0.055 * growth * belly ** 2), -depth * belly * (1 + 0.1 * growth))
    const face = point(across * (1 - wall), -depth * belly * (0.79 - 0.75 * septum - 0.05 * flare * growth))
    return {
      back,
      face,
    }
  })
}
/** Roll a cut end shut. Keep the two ends of the U and the last row of the roll welded. */
function roundEnd(end: Station, t: number, step: number): Station {
  const angle = step / rimSteps * Math.PI / 2
  const theta = whorlAngle(t)
  const tangent = new Vector3(-Math.sin(theta), Math.cos(theta), 0)
  return end.map(({back, face}) => {
    if (back === face) {
      return {
        back,
        face,
      }
    }
    const half = face.clone().sub(back).multiplyScalar(0.5)
    const mid = back.clone().add(half).addScaledVector(tangent, half.length() * Math.sin(angle))
    if (Math.abs(step) === rimSteps) {
      return {
        back: mid,
        face: mid,
      }
    }
    return {
      back: mid.clone().addScaledVector(half, -Math.cos(angle)),
      face: mid.addScaledVector(half, Math.cos(angle)),
    }
  })
}
/** Short hulls across each septum, longer staves around each pocket. A hull around a whole turn would fill the spiral and roof over the chambers. */
function shellHulls(stations: Array<Station>) {
  const hulls: Array<Hull> = []
  const u = new Vector3
  const v = new Vector3
  const thickness = new Vector3
  const stave = (start: number, end: number, divisions: number) => {
    const span = sides / divisions
    for (let j = 0; j < sides; j += span) {
      const points: Array<number> = []
      let weight = 0
      for (let i = start; i <= end; i++) {
        const sample = i === start || i === end || i % 3 === 0 || (i - rimSteps) % steps === 0
        for (let k = j; k <= j + span; k++) {
          const {back, face} = stations[i][k]
          if (sample && (k === j || k === j + span || k % 2 === 0)) {
            points.push(back.x, back.y, back.z)
            if (back !== face) {
              points.push(face.x, face.y, face.z)
            }
          }
          if (i === end || k === j + span) {
            continue
          }
          // Share out the mass by carved volume, not the volume of the bounding hulls. For each little quad, take its oriented area times the mean thickness through it.
          const opposite = stations[i + 1][k + 1]
          u.subVectors(opposite.back, back)
          v.subVectors(stations[i][k + 1].back, stations[i + 1][k].back)
          thickness.subVectors(face, back).add(opposite.face).sub(opposite.back)
          weight += Math.abs(u.cross(v).dot(thickness))
        }
      }
      hulls.push({
        points: new Float32Array(points),
        share: weight,
      })
    }
  }
  let start = 0
  for (let i = 0; i <= chambers; i++) {
    const crest = rimSteps + i * steps
    // The tiny early chambers need fewer staves. The broad terminal scoop needs two lengths or its hulls cut chords across the mouth.
    const divisions = i < 6 ? 2 : (i < 12 ? 4 : 6)
    stave(start, crest + steps / 4, divisions)
    start = crest + 3 * steps / 4
    stave(crest + steps / 4, start, divisions)
  }
  stave(start, stations.length - 1, 6)
  const total = hulls.reduce((sum, hull) => sum + hull.share, 0)
  for (const hull of hulls) {
    hull.share /= total
  }
  return hulls
}

export default class TideLedgerGeometry extends BufferGeometry {
  readonly hulls: Array<Hull>
  constructor() {
    super()
    const coil = Array.from({length: mouth * steps + 1}, (_, i) => section(i / steps))
    const stations = [
      ...Array.from({length: rimSteps}, (_, i) => roundEnd(coil[0], 0, i - rimSteps)),
      ...coil,
      ...Array.from({length: rimSteps}, (_, i) => roundEnd(coil.at(-1)!, mouth, i + 1)),
    ]
    const vertices = new Map<Vector3, number>
    const index = (p: Vector3) => {
      const i = vertices.get(p) ?? vertices.size
      vertices.set(p, i)
      return i
    }
    const rows = stations.map(row => row.map(({back, face}) => ({
      back: index(back),
      face: index(face),
    })))
    const indices: Array<number> = []
    const quad = (a: number, b: number, c: number, d: number) => {
      if (a !== b && b !== c && c !== a) {
        indices.push(a, b, c)
      }
      if (a !== c && c !== d && d !== a) {
        indices.push(a, c, d)
      }
    }
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1]
      const b = rows[i]
      for (let j = 0; j < sides; j++) {
        quad(a[j].back, a[j + 1].back, b[j + 1].back, b[j].back)
        quad(a[j].face, b[j].face, b[j + 1].face, a[j + 1].face)
      }
    }
    // Center the sawn sole, not the eye of the spiral, on the socket. The mouth leans in over the heel and a little toward the doorway.
    const points = vertices.keys().toArray()
    const bounds = new Box3
    const floor = bounds.setFromPoints(points).min.y + 0.135
    const foot = bounds.setFromPoints(points.filter(p => p.y <= floor)).getCenter(new Vector3)
    const turn = new Quaternion
    turn.setFromAxisAngle(new Vector3(0, 1, 0), -0.24)
    const positions = new Float32Array(3 * points.length)
    for (const [i, p] of points.entries()) {
      const h = Math.max(0, p.y - floor)
      p.set(p.x - foot.x - 0.11 * h, h, p.z - foot.z + 0.14 * h).applyQuaternion(turn).toArray(positions, i * 3)
    }
    this.setAttribute('position', new BufferAttribute(positions, 3))
    this.setIndex(indices)
    this.computeVertexNormals()
    this.hulls = shellHulls(stations)
  }
}
