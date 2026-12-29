import type {Side} from './shapes.ts'

import {smoothstep} from 'math'

import {circle, curve, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {bump, power, sides} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {abs, cos, max, min, PI, sin} = Math
/** the abdomen from its tip up into the breastplate: height, half its breadth and half its depth */
const girth = [
  [1.435, 0, 0],
  [1.49, 0.163, 0.145],
  [1.56, 0.26, 0.222],
  [1.76, 0.415, 0.322],
  [2.05, 0.495, 0.378],
  [2.29, 0.508, 0.395],
  [2.47, 0.489, 0.39],
  [2.725, 0.415, 0.33],
  [2.87, 0.3, 0.26],
]
/** the heights at which its plates begin */
const seams = [1.535, 1.665, 1.817, 1.989, 2.175, 2.364, 2.55]
/** the breastplate from below to the neck: height, half its breadth and half its depth */
export const collar = [
  [2.667, 0, 0],
  [2.676, 0.404, 0.301],
  [2.694, 0.5, 0.384],
  [2.721, 0.521, 0.408],
  [2.742, 0.49, 0.376],
  [2.761, 0.507, 0.399],
  [2.85, 0.497, 0.411],
  [2.954, 0.466, 0.398],
  [3.058, 0.413, 0.352],
  [3.124, 0.367, 0.287],
  [3.15, 0.345, 0.255],
  [3.163, 0.351, 0.261],
  [3.19, 0.322, 0.24],
  [3.194, 0.281, 0.213],
  [3.191, 0, 0],
]
/** the head from the neck to the edge of its shovel, the same way */
const mask = [
  [3.016, 0, 0],
  [3.136, 0.216, 0.178],
  [3.195, 0.25, 0.207],
  [3.245, 0.251, 0.211],
  [3.304, 0.217, 0.196],
  [3.321, 0.196, 0.17],
  [3.343, 0.206, 0.153],
  [3.39, 0.23, 0.102],
  [3.43, 0.214, 0.059],
  [3.449, 0.198, 0.03],
  [3.439, 0.162, 0.017],
  [3.42, 0, 0],
]

/** The body of the beetle, from the tip of its abdomen to the teeth it digs with. */
export default class Scarab extends StrokedSegment {
  override apply() {
    this.abdomen()
    this.breastplate()
    this.scutellum()
    this.head()
    this.horns()
    for (const side of sides) {
      this.eye(side)
      this.jaw(side)
    }
  }

  /** A place on the beetle, given as if it stood upright. The weight of the sun bows it back from the visitor, and it twists a little from its tail to its head. */
  at(x: number, y: number, z: number) {
    const twist = 0.21 * (y - 2.67)
    const drift = 0.28 * sin(2.16 * (y - 1.53)) - 0.07 * (y - 2.45)
    const lean = 0.112 * cos(2.37 * (y - 1.72)) * smoothstep(1.42, 2.68, y)
    const weight = smoothstep(1.84, 3.035, y)
    return v(x * cos(twist) + z * sin(twist) + lean, y - 0.172 * weight, drift + z * cos(twist) - x * sin(twist) + 0.115 * smoothstep(2.94, 3.45, y))
  }

  /** the rows of the breastplate, like those of its table, and how many stations each of them has */
  protected dome(detail: number) {
    return {
      rows: curve(collar, detail),
      stations: 40 * detail,
    }
  }

  /** how far a place on a compound eye stands out, as a factor */
  protected facets(_isSimple: boolean, _angle: number, _fromPole: number) {
    return 1
  }

  /** how far the ornament on the breastplate stands out */
  protected gorget(_isSimple: boolean, _height: number, _angle: number) {
    return 0
  }

  /** the directions of the stations around the abdomen */
  protected parallels(detail: number) {
    return circle(40 * detail, angle => angle)
  }

  /** the rows of the abdomen: their height and how far they stand out */
  protected plates(detail: number, outline: ReadonlyArray<ReadonlyArray<number>>) {
    return curve(outline, detail, {crease: 56})
  }

  /** how far the openings it breathes through stand out of the abdomen */
  protected spiracles(_isSimple: boolean, _height: number, _angle: number) {
    return 0
  }

  /** Its plates are bevels of a single skin instead of scales that cut into each other. They sweep down on its back and up on its belly. */
  private abdomen() {
    // height and how far it stands out
    const outline = [[1.435, 0], [1.466, 0.008], [1.5, 0]]
    for (const [i, height] of seams.entries()) {
      const pitch = (seams[i + 1] ?? 2.72) - height
      outline.push([height, -0.019], [height + 0.005, 0.015], [height + 0.021, 0.021], [height + 0.81 * pitch, -0.001])
    }
    outline.push([2.74, -0.004], [2.87, -0.02])
    this.mesh.carving.loft(detail => {
      const parallels = this.parallels(detail)
      const rows = this.plates(detail, outline).map(([height, bevel]) => {
        if (height === girth[0][0]) {
          return [this.at(0, height, 0)]
        }
        const [breadth, depth] = interpolate(girth, height)
        const swell = smoothstep(1.435, 1.95, height) * smoothstep(2.84, 2.48, height)
        return parallels.map(angle => {
          const [s, c] = [sin(angle), cos(angle)]
          const hinge = bump((abs(c) - 0.38) / 0.105)
          const keel = bump(s / 0.19) * (c > 0 ? 0.032 : -0.015)
          // Between the hips, the plates on the belly merge into one, which runs out beneath the rim of the breastplate.
          const chest = smoothstep(2.014, 2.203, height) * smoothstep(0.29, -0.62, c)
          const relief = smoothstep(2.7, 2.58, height)
          const breast = 0.033 * cos(4 * angle) - 0.023 * bump(s / 0.071) + 0.031 * bump((height - 2.12 - abs(s) * 0.223) / 0.055)
          const out = this.spiracles(detail === 1, height, angle) + (1 - chest) * bevel + chest * relief * breast + swell * relief * (keel - 0.019 * hinge + 0.017 * bump((abs(c) - 0.22) / 0.107))
          const y = height + swell * (0.133 * abs(s) ** 0.95 - 0.073) * c
          return this.at((breadth + out) * s, y, (depth + out) * power(c, 0.83))
        })
      })
      return [...rows, [this.at(0, 2.87, 0)]]
    }, [5, 13, 21, 28], false, 51)
  }

  /** a polished dome with a rolled edge, which overhangs two hollows right behind the eyes */
  private breastplate() {
    this.mesh.carving.loft(detail => {
      const {rows, stations} = this.dome(detail)
      return rows.map(([height, breadth, depth]) => circle(breadth ? stations : 1, angle => {
        const [s, c] = [sin(angle), cos(angle)]
        const rear = smoothstep(2.89, 2.69, height)
        const notch = bump((abs(s) - 0.63) / 0.13) * max(0, c)
        const neck = smoothstep(2.955, 3.19, height)
        const lower = max(0, -c) * (0.078 * bump(s / 0.19) - 0.025 * bump((abs(s) - 0.45) / 0.2))
        const upper = max(0, c) * (0.03 * bump(s / 0.1) - 0.028 * bump((abs(s) - 0.45) / 0.26) + 0.028 * bump((abs(s) - 0.784 + 0.094 * neck) / 0.08))
        const out = this.gorget(detail === 1, height, angle)
        const groove = min(1, breadth / 0.26) * (0.042 * notch * neck + lower * smoothstep(2.728, 2.879, height) + upper)
        const drop = (0.083 * rear + 0.029 * neck) * abs(c) ** 2.5 * smoothstep(0, 0.34, breadth)
        return this.at(1.069 * (breadth + out) * power(s, 0.87), height - drop - 0.036 * neck * notch * smoothstep(0, 0.325, breadth), (depth + out - groove) * power(c, 0.804))
      }))
    }, [4, 9], false, 47)
  }

  /** a bulging eye in its socket */
  private eye(side: Side) {
    const axis = this.at(0, 3.29, 0).sub(this.at(0, 3.18, 0))
    const facing = this.at(side * 0.32, 3.24, 0.12).sub(this.at(0, 3.24, 0))
    this.mesh.carving.unite(() => {
      this.cabochon(this.at(side * 0.236, 3.253, 0.048), [0.15, 0.129, 0.081], {
        axis,
        facing,
        stations: 12,
        steps: 6,
      })
      this.cabochon(this.at(side * 0.256, 3.267, 0.066), [0.125, 0.094, 0.101], {
        axis,
        facing,
        relief: (isSimple, angle, fromPole) => this.facets(isSimple, angle, fromPole),
        stations: 14,
        steps: 7,
      })
    })
  }

  /** a flat head that ends in a shovel with six teeth */
  private head() {
    this.mesh.carving.loft(detail => curve(mask, detail, {crease: 87}).map(([height, breadth, depth]) => circle(breadth ? 36 * detail : 1, angle => {
      const [s, c] = [sin(angle), cos(angle)]
      const lip = smoothstep(3.304, 3.441, height)
      const tooth = (1 - abs(cos(3 * PI * s))) ** 1.26
      const crown = (0.054 * tooth + 0.013 * cos(6 * angle)) * lip * smoothstep(0.081, 0.166, breadth)
      const brow = 0.023 * bump((abs(s) - 0.63) / 0.17) * bump((height - 3.287) / 0.085)
      return this.at(breadth * s * 1.137, height + crown + 0.022, (depth + brow + depth * 0.188 * tooth * lip) * c + 0.061 * smoothstep(3.24, 3.416, height))
    })), [4, 7], false, 40)
  }

  /** Two little horns on the ridge between the eyes. They are broadest within the head, so they grow out of it. */
  private horns() {
    this.mesh.carving.unite(() => {
      for (const side of sides) {
        this.stroke([
          [0.05, 3.318, 0.15, 0],
          [0.051, 3.32, 0.182, 0.054],
          [0.052, 3.324, 0.209, 0.034],
          [0.054, 3.34, 0.233, 0.021],
          [0.058, 3.369, 0.254, 0.012],
          [0.063, 3.415, 0.27, 0],
        ].map(([x, y, z, thick]) => [this.at(side * x, y, z), thick]), {stations: 8})
      }
    })
  }

  private jaw(side: Side) {
    this.stroke([
      [0.05, 3.226, -0.165, 0],
      [0.09, 3.23, -0.203, 0.05, 0.037],
      [0.127, 3.256, -0.213, 0.062, 0.045],
      [0.137, 3.302, -0.198, 0.052, 0.04],
      [0.113, 3.351, -0.163, 0.038, 0.034],
      [0.068, 3.381, -0.133, 0.024, 0.024],
      [0.018, 3.372, -0.115, 0],
    ].map(([x, y, z, breadth, depth]) => [this.at(side * x, y, z), breadth, depth]), {stations: 8})
  }

  /** the small triangle between the wing cases, set like the tongue of a buckle */
  private scutellum() {
    this.stroke([
      [2.699, 0.348, 0],
      [2.654, 0.38, 0.173, 0.033],
      [2.624, 0.412, 0.195, 0.047],
      [2.597, 0.414, 0.182, 0.049],
      [2.535, 0.429, 0.094, 0.046],
      [2.378, 0.419, 0],
    ].map(([y, z, breadth, depth]) => [this.at(0, y, z), breadth, depth]), {
      crease: 51,
      stations: 14,
    })
  }
}
