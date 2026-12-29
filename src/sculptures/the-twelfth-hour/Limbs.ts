import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {CarvedHull} from '../lib/Carving.ts'
import type Armillary from './Armillary.ts'
import type Scarab from './Scarab.ts'
import type {Side} from './shapes.ts'
import type {Vector3} from 'three/webgpu'

import Path from '../lib/Path.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {held} from './Armillary.ts'
import {sides} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {abs, cos, PI, sin} = Math
/** The collar of a hip from its root in the body to the socket the thigh turns in: how far along its axis and its radius, both in shares of the size of the leg. */
const coxa = [[-0.2, 0], [-0.16, 0.09], [-0.03, 0.124], [0.07, 0.134], [0.128, 0.152], [0.158, 0.144], [0.15, 0.114], [0.13, 0]]
/** A thigh with the ring it turns on and the ball of the knee, in a single skin. The first two columns tell where: a share of the way to the knee, and how far past that in shares of the size. Then half its breadth and half its depth. */
const femur = [
  [0, 0.06, 0, 0],
  [0, 0.12, 0.092, 0.07],
  [0, 0.185, 0.116, 0.09],
  [0, 0.23, 0.086, 0.062],
  [0, 0.31, 0.11, 0.074],
  [0.54, 0, 0.139, 0.092],
  [0.77, 0, 0.096, 0.066],
  [1, -0.13, 0.074, 0.062],
  [1, -0.066, 0.088, 0.08],
  [1, 0, 0.098, 0.096],
  [1, 0.062, 0.077, 0.076],
  [1, 0.096, 0, 0],
]
/** A shin the same way. It leaves the knee as a thin neck, or the two would cut into each other almost flush, and becomes a blade toward the foot. */
const tibia = [
  [0, -0.02, 0, 0],
  [0, 0.04, 0.05, 0.046],
  [0, 0.12, 0.06, 0.054],
  [0, 0.17, 0.068, 0.058],
  [0.45, 0, 0.06, 0.05],
  [0.684, 0, 0.066, 0.054],
  [0.883, 0, 0.092, 0.066],
  [0.956, 0, 0.1, 0.08],
  [1, 0, 0.088, 0.076],
  [1, 0.012, 0, 0],
]
/** the sickle a leg stands on: the share of the way to its tip and how thick it is there */
const claw = [[0, 0], [0.12, 0.036], [0.32, 0.043], [0.52, 0.038], [0.71, 0.027], [0.87, 0.014], [1, 0]]
/** how many links a feeler has, and each of them from its neck to its rim: a share of its length and how thick it is there */
const links = 5
const link = [[0.03, 0.019], [0.93, 0.036]]
/** the rows of the shin where its colliders are parted */
const parting = [4, 5]
/** The four teeth a scarab digs with, from the elbow to the hand: the share of the way along the shin, its length, and how far it leads toward the hand before it bends back. */
const teeth = [[0.35, 0.145, 0.5], [0.545, 0.185, 0.6], [0.74, 0.2, 0.72], [0.93, 0.19, 1.15]]

type Leg = {
  ankle: Vector3
  hip: Vector3
  knee: Vector3
  /** the middle of the body beside the hip */
  middle: Vector3
  /** roughly where the outside of the leg faces */
  outward: Vector3
  size: number
}

type Shin = {
  /** the way it runs */
  along: Vector3
  /** a place within it, by the share of the way from the knee to its end */
  at: (way: number) => Vector3
  /** the side its teeth are on */
  edge: Vector3
  /** where its broad side faces */
  flat: Vector3
  /** the colliders that follow its bow, parted at `parting` */
  hulls: Array<CarvedHull>
  size: number
}

/** The antennae and the six legs of the beetle. Two of them hold the sun, the others stand on the roofs of the temple. */
export default class Limbs extends StrokedSegment<CarvedMesh & {
  readonly armillary: Armillary
  readonly scarab: Scarab
}> {
  override apply() {
    for (const side of sides) {
      this.antenna(side)
      this.foreleg(side)
      this.middleLeg(side)
      this.hindLeg(side)
    }
  }

  /** a bent shaft with a fan of seven blades, the longest one on the outside */
  private antenna(side: Side) {
    const at = (x: number, y: number, z: number) => this.mesh.scarab.at(side * x * 1.05, y + 0.014, z)
    this.stroke([
      [0.202, 3.232, -0.05, 0],
      [0.269, 3.266, -0.039, 0.035],
      [0.323, 3.282, -0.005, 0.029],
      [0.427, 3.275, 0.097, 0.019],
      [0.474, 3.29, 0.137, 0.031],
      [0.485, 3.329, 0.18, 0.026],
      [0.449, 3.365, 0.235, 0.02],
      [0.41, 3.391, 0.264, 0.024],
      [0.38, 3.398, 0.281, 0],
    ].map(([x, y, z, thick]) => [at(x, y, z), thick]), {
      cuts: [3, 5],
      stations: 7,
    })
    this.mesh.carving.unite(() => {
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        const root = at(0.475 - 0.089 * t, 3.337 + 0.054 * t, 0.19 + 0.083 * t)
        const way = v(side * (0.143 - 0.238 * t), 0.117 + 0.093 * t, 0.055 + 0.013 * t)
        const curl = v(-side * 0.038, 0.018 * (1 - t), 0.027)
        const blade = [[-0.035, 0], [0.14, 0.008], [0.68, 0.018], [0.942, 0.014], [1, 0]]
        this.stroke(blade.map(([along, breadth]) => [root.clone().addScaledVector(way, along).addScaledVector(curl, along ** 2), breadth, breadth * 2.294]), {stations: 5})
      }
    })
  }

  /** It stands on its claw, and the feeler lies on the roof beside it. */
  private foot(ankle: Vector3, roof: number, {along, edge}: Shin, clawHeading: Vector3, feelerHeading: Vector3) {
    const toe = (side: Side, heading: Vector3, way: ReadonlyArray<readonly [number, number]>) => {
      const root = ankle.clone().addScaledVector(edge, side * 0.036)
      return [
        root.clone().addScaledVector(along, -0.06),
        root.clone().addScaledVector(along, 0.018),
        ...way.map(([out, height]) => root.clone().addScaledVector(heading, out).setY(roof + height)),
      ]
    }
    this.toes(
      toe(1, clawHeading, [[0.095, 0.108], [0.155, 0.068], [0.187, 0.012], [0.19, -0.03]]),
      toe(-1, feelerHeading, [[0.09, 0.075], [0.15, 0.033], [0.22, 0.028], [0.28, 0.032], [0.33, 0.05]]),
    )
  }

  /** It reaches up to the meridian. The claw hooks around one side of it, the feeler winds around the other. */
  private foreleg(side: Side) {
    const angle = side < 0 ? 1.071 : 1.1
    /** a place at the meridian, by the angle along it, how far it is out of its middle and how far beside it */
    const at = ([along, out, beside]: ReadonlyArray<number>) => this.mesh.armillary.onMeridian(held.longitude, side * (angle + along), held.radius + out, beside)
    const shin = this.leg({
      ankle: at([-0.14, 0.13, -0.078]),
      hip: this.mesh.scarab.at(side * 0.223, 2.963, -0.239),
      middle: this.mesh.scarab.at(0, 2.963, 0),
      knee: side > 0 ? v(0.616, 3.053, -0.707) : v(-0.828, 3.224, -0.6),
      outward: v(side, -0.15, 0),
      size: 1.06,
    })
    this.rake(shin)
    this.toes([
      [-0.2, 0.14, -0.07],
      [-0.125, 0.122, -0.038],
      [-0.055, 0.086, 0.008],
      [-0.005, 0.054, 0.047],
      [0.03, 0.006, 0.066],
      [0.045, -0.042, 0.045],
      [0.05, -0.058, 0.004],
    ].map(at), [
      [-0.2, 0.105, -0.1],
      [-0.12, 0.085, -0.092],
      [-0.045, 0.036, -0.08],
      [0.025, -0.012, -0.07],
      [0.085, -0.052, -0.042],
      [0.13, -0.064, 0.01],
      [0.165, -0.034, 0.055],
      [0.195, 0.024, 0.07],
    ].map(at))
  }

  /** It reaches down on the front of a tower. */
  private hindLeg(side: Side) {
    const isLeft = side < 0
    const ankle = isLeft ? v(-1.02, 1.268, 0.19) : v(1.02, 1.266, 0.2)
    const shin = this.leg({
      ankle,
      hip: this.mesh.scarab.at(side * 0.233, 2.29, -0.289),
      middle: this.mesh.scarab.at(0, 2.29, 0),
      knee: isLeft ? v(-0.893, 1.82, -0.46) : v(1.195, 1.828, -0.125),
      outward: v(side, 0, 0.07),
      size: 0.945,
    })
    this.saw(shin)
    this.foot(ankle, 1.119, shin, v(-side * 0.1, 0, 0.995), v(-side * 0.86, 0, 0.51))
  }

  private leg({ankle, hip, knee, middle, outward, size}: Leg): Shin {
    const {carving} = this.mesh
    const thigh = knee.clone().sub(hip)
    const shin = ankle.clone().sub(knee)
    const over = outward.clone().cross(thigh).normalize()
    const along = thigh.clone().normalize()
    const aside = over.clone().cross(along)
    // The collar faces halfway between straight out of the body and along the thigh.
    const axis = hip.clone().sub(middle).normalize().add(along).normalize()
    const front = over.clone().cross(axis).normalize()
    const upper = axis.clone().cross(front)
    carving.loft(detail => curve(coxa, detail).map(([way, radius]) => circle(radius ? 12 * detail : 1, angle => {
      return hip.clone().addScaledVector(axis, way * size).addScaledVector(front, radius * size * cos(angle)).addScaledVector(upper, radius * size * sin(angle))
    })), [], false, 60)
    this.stroke(femur.map(([share, past, breadth, depth]) => {
      const way = share + past * size / thigh.length()
      return [hip.clone().lerp(knee, way).addScaledVector(aside, -0.092 * sin(PI * way)), breadth * size, depth * size]
    }), {
      cuts: [5, 7],
      guide: over,
      isBlunt: true,
      stations: 10,
    })
    const flat = outward.clone().cross(shin).normalize()
    const edge = shin.clone().cross(flat).normalize()
    const at = (way: number) => knee.clone().lerp(ankle, way).addScaledVector(edge, 0.084 * sin(PI * way))
    this.stroke(tibia.map(([share, past, breadth, depth]) => [at(share + past * size / shin.length()), size * breadth, size * depth]), {
      cuts: parting,
      guide: flat,
      stations: 9,
    })
    return {
      along: shin.clone().normalize(),
      at,
      edge,
      flat,
      hulls: carving.hulls.slice(-1 - parting.length),
      size,
    }
  }

  private middleLeg(side: Side) {
    const isLeft = side < 0
    const ankle = isLeft ? v(-0.71, 1.375, -1.12) : v(0.7, 1.375, -1.11)
    const shin = this.leg({
      ankle,
      hip: this.mesh.scarab.at(side * 0.201, 2.584, -0.296),
      middle: this.mesh.scarab.at(0, 2.584, 0),
      knee: isLeft ? v(-1.152, 2.202, -0.81) : v(1.078, 2.647, -0.886),
      outward: v(side, 0, -0.3),
      size: 0.99,
    })
    this.saw(shin)
    this.foot(ankle, 1.224, shin, v(-0.42 * side, 0, -0.907), v(-0.98 * side, 0, 0.2))
  }

  /** the teeth of a front shin, which bend back toward the elbow */
  private rake({along, at, edge, flat}: Shin) {
    const tooth = [[-0.1, 0], [0.14, 0.05], [0.32, 0.036], [0.56, 0.027], [0.81, 0.017], [1, 0]]
    for (const [way, length, ahead] of teeth) {
      const root = at(way).addScaledVector(edge, 0.03)
      this.stroke(tooth.map(([share, thick]) => [
        root.clone().addScaledVector(edge, share * length).addScaledVector(along, length * (ahead * share - 0.55 * share * abs(share))),
        thick,
        0.8 * thick,
      ]), {
        guide: flat,
        stations: 8,
      })
    }
  }

  /** The teeth of the other shins, which a scarab doesn’t have. Each of them joins the collider it grows from, or a single one would close the gaps of the whole saw. */
  private saw({along, at, edge, flat, hulls, size}: Shin) {
    const {carving} = this.mesh
    const tooth = [[-0.2, 0], [0.155, 0.066], [0.57, 0.034], [1, 0]]
    for (let k = 0; k < 5; k++) {
      const way = 0.282 + 0.156 * k
      const root = at(way).addScaledVector(edge, size * 0.021)
      const reach = (0.074 + 0.012 * k) * size
      const slant = along.clone().multiplyScalar(0.042 + 0.024 * k)
      this.stroke(tooth.map(([share, thick]) => [root.clone().addScaledVector(edge, share * reach).addScaledVector(slant, share ** 2), thick, thick * 0.624]), {guide: flat})
      const {points, volume} = carving.hulls.pop()!
      const hull = hulls[parting.filter(row => way >= tibia[row][0]).length]
      hull.points.push(...points)
      hull.volume += volume
    }
  }

  /** The two toes of every leg, each along the points it passes: a claw, and a feeler whose links get broader until the next one begins. */
  private toes(clawWay: ReadonlyArray<Vector3>, feelerWay: ReadonlyArray<Vector3>) {
    const [hook, feeler] = [clawWay, feelerWay].map(points => Path.through(points, points.map(() => v(0, 1, 0))))
    this.stroke(claw.map(([share, thick]) => [hook.at(share).point, thick]), {stations: 8})
    this.stroke([
      [0, 0],
      ...samples(links, i => link.map(([share, thick]) => [(i + share) / links, thick * (1 - 0.05 * i)])).flat(),
      [1, 0],
    ].map(([share, thick]) => [feeler.at(share).point, thick]), {
      crease: 60,
      cuts: [5],
      stations: 8,
    })
  }
}
