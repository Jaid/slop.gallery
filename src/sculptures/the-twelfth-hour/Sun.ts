import type CarvedMesh from '../lib/CarvedMesh.ts'
import type Armillary from './Armillary.ts'
import type {Side} from './shapes.ts'

import {circle, curve, samples} from '../lib/sections.ts'
import {power, sides, tau} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {abs, cos, PI, sin} = Math
/** The medal from the middle of its front around the rim to that of its back: radius and how far ahead. */
const medal = [
  [0, 0.139],
  [0.134, 0.126],
  [0.207, 0.1],
  [0.228, 0.089],
  [0.232, 0.118],
  [0.248, 0.125],
  [0.268, 0.108],
  [0.272, 0.049],
  [0.269, -0.072],
  [0.25, -0.11],
  [0.222, -0.14],
  [0.193, -0.127],
  [0, -0.14],
]
/** The eyeball from its pupil over the cupped iris to its root: radius and how far it stands out. */
const ball = [
  [0, 0.143],
  [0.029, 0.145],
  [0.035, 0.203],
  [0.065, 0.193],
  [0.071, 0.172],
  [0.08, 0.189],
  [0.128, 0.166],
  [0.183, 0.133],
  [0.211, 0.047],
  [0, 0.026],
]
const rays = 16

/** The sun as a medal with two sides: the key of life for whoever enters, and an eye that looks back at who walks around it. */
export default class Sun extends StrokedSegment<CarvedMesh & {readonly armillary: Armillary}> {
  override apply() {
    const {carving} = this.mesh
    carving.unite(() => {
      this.medal()
      this.ankh()
    })
    // Not part of the same collider, so the sky between the rays stays open.
    for (let i = 0; i < rays; i++) {
      this.ray(i)
    }
    carving.unite(() => {
      this.eyeball()
      for (const side of sides) {
        this.lid(side)
      }
      this.brow()
      this.markings()
    })
  }

  /** how deep the iris is cut, by the distance from the middle of the pupil and the direction from there */
  protected iris(_isSimple: boolean, _radius: number, _angle: number) {
    return 0
  }

  /** Its ends splay like the towers of the gate, and it follows the curvature of the medal. */
  private ankh() {
    const {carving} = this.mesh
    const at = (x: number, y: number, height: number) => this.mesh.armillary.sky.at(x, y, 0.131 + 0.244 * y - 0.69 * (x * x + y * y) + height)
    carving.loft(detail => circle(20 * detail, turn => {
      const x = 0.069 * sin(turn) * (1 + 0.257 * cos(turn))
      const y = 0.095 + 0.094 * cos(turn)
      return circle(6 * detail, angle => {
        const out = 0.024 * sin(angle)
        return at(x + out * sin(turn), y + out * cos(turn), 0.017 + 0.036 * cos(angle))
      })
    }), [], true)
    const section = [[-1, -0.02], [1, -0.02], [1, 0.031], [0.74, 0.049], [-0.74, 0.049], [-1, 0.032]]
    const bar = (isUpright: boolean, stations: ReadonlyArray<number>) => {
      const place = (along: number, aside: number, height: number) => (isUpright ? at(aside, along, height) : at(along, aside, height))
      carving.loft(detail => [
        [place(stations[0], 0, 0)],
        ...stations.map(along => {
          const half = isUpright ? 0.022 + 0.027 * (along / 0.214) ** 2 : 0.023 + 0.014 * (along / 0.176) ** 2
          return curve(section, detail, {
            closed: true,
            crease: 21,
          }).map(([aside, height]) => place(along, half * aside, height + (isUpright ? 0 : 0.006)))
        }),
        [place(stations.at(-1)!, 0, 0)],
      ], [], false, 32)
    }
    bar(true, [-0.204, -0.18, -0.104, -0.02, 0.014])
    bar(false, [-0.176, -0.103, 0, 0.103, 0.176])
  }

  /** a place on the back of the medal, by how far it stands out there */
  private behind(x: number, y: number, out: number) {
    return this.mesh.armillary.sky.at(x, y, -out - 0.25 * y)
  }

  private brow() {
    this.stroke(samples(12, i => {
      const t = i / 11
      const y = 0.098 + 0.089 * sin(t * PI) ** 1.16 - 0.009 * t
      return [this.behind(0.186 - 0.39 * t, y, 0.148), i === 0 || i === 11 ? 0 : 0.021 * (1 - 0.52 * t)]
    }))
  }

  private eyeball() {
    this.mesh.carving.loft(detail => curve(ball, detail, {crease: 47}).map(([radius, height]) => circle(radius ? 24 * detail : 1, angle => {
      const out = height + (height > 0.155 ? this.iris(detail === 1, radius, angle) : 0)
      const y = radius * cos(angle) + 0.025
      return this.behind(radius * sin(angle), y, out)
    })))
  }

  /** a heavy lid that is drawn far past the eyeball, as with kohl */
  private lid(side: Side) {
    const {breadth, height, open} = side > 0 ? {
      breadth: 0.034,
      height: 0.032,
      open: 0.078,
    } : {
      breadth: 0.021,
      height: 0.018,
      open: 0.08,
    }
    this.mesh.carving.loft(detail => samples(16 * detail + 1, i => {
      const turn = PI * i / (16 * detail)
      const u = -cos(turn)
      const wide = sin(turn)
      return circle(abs(u) === 1 ? 1 : 7 * detail, angle => {
        const y = 0.03 + 0.026 * u + side * open * wide ** 1.58 + side * breadth * wide ** 0.54 * (1 - cos(angle))
        const globe = 0.194 - 0.053 * u ** 2
        const out = 0.124 + (globe - 0.124) * (0.66 + 0.34 * power(cos(angle), 0.6)) + height * sin(angle) * wide ** 0.63
        return this.mesh.armillary.sky.at(0.19 * u, y, -out - 0.27 * y)
      })
    }))
  }

  /** The two that a falcon has beneath its eye, which grow out of the lower lid: one runs down to a point, the other one curls up. */
  private markings() {
    const lines = [
      [
        [0.016, -0.039, 0.164, 0],
        [0.015, -0.062, 0.178, 0.027],
        [0.027, -0.12, 0.149, 0.018],
        [0.065, -0.212, 0.136, 0],
      ],
      [
        [-0.046, -0.039, 0.179, 0],
        [-0.061, -0.062, 0.176, 0.019],
        [-0.073, -0.106, 0.15, 0.015],
        [-0.094, -0.142, 0.146, 0.013],
        [-0.127, -0.151, 0.146, 0.012],
        [-0.159, -0.133, 0.145, 0.012],
        [-0.166, -0.105, 0.144, 0.012],
        [-0.149, -0.078, 0.144, 0.013],
        [-0.127, -0.074, 0.146, 0.012],
        [-0.109, -0.09, 0.148, 0.011],
        [-0.117, -0.11, 0.146, 0.009],
        [-0.133, -0.113, 0.145, 0],
      ],
    ]
    for (const line of lines) {
      this.stroke(line.map(([x, y, out, thick]) => [this.behind(x, y, out), thick]))
    }
  }

  private medal() {
    this.mesh.carving.loft(detail => curve(medal, detail, {crease: 55}).map(([radius, ahead]) => circle(radius ? 32 * detail : 1, angle => {
      const y = radius * cos(angle)
      return this.mesh.armillary.sky.at(radius * sin(angle), y, ahead * (1 + y * 1.94))
    })))
  }

  /** Every other one is a flame, the ones between them are blades. */
  private ray(index: number) {
    const isFlame = index % 2 !== 0
    // It leaves daylight between itself and the axle.
    const angle = tau * (index + 0.5) / rays + 0.143 * (1 - 2 * (index % 8) / 7)
    const steps = isFlame ? 7 : 4
    this.mesh.carving.loft(detail => samples(steps * detail + 1, i => {
      const t = i / (steps * detail)
      const turn = angle + (isFlame ? 0.072 * sin(7.5 * t - 0.47) : -0.078 * t * t)
      const out = 0.203 + (isFlame ? 0.255 : 0.347) * t
      const half = 0.055 * (1 - t) ** 1.109
      return circle(t === 0 || t === 1 ? 1 : (isFlame ? 6 : 4) * detail, around => {
        const [c, s] = [cos(around), sin(around)]
        // A flame is round, a blade has four edges.
        const size = half / (isFlame ? 1 : abs(c) + abs(s))
        const ahead = s * size * 0.88 + (isFlame ? 0.01 : -0.075) * t
        return this.mesh.armillary.sky.at(out * sin(turn) + c * size * cos(turn), out * cos(turn) - c * size * sin(turn), ahead)
      })
    }), isFlame ? [4] : [], false, isFlame ? 113 : 43)
  }
}
