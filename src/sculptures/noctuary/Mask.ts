import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, cubic, curve, samples, v} from '../lib/sections.ts'

const {cos, sin, PI, sqrt} = Math
/** Turns just the head, with the bill inclined toward someone at the edge of the socket. */
const head = (x: number, y: number, z: number) => v(x, y, z)
  .applyAxisAngle(v(1, 0, 0), 0.145).applyAxisAngle(v(0, 0, 1), -0.07)
  .applyAxisAngle(v(0, 1, 0), 0.235).add(v(0, 4.015, 0.185))
const horn = (t: number) => cubic(v(0.035, 0.083, 0.884), v(0.297, 0.53, 0.856), v(0.8, 0.269, 0.34), v(1.115, 0.963, -0.263), t)

/** The head, with one face awake and another asleep on its nape. */
export default class Mask extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const crown = [[-0.748, 0], [-0.704, 0.424], [-0.583, 0.731], [-0.42, 0.918], [-0.17, 0.987], [0.072, 1], [0.255, 0.981], [0.401, 0.898], [0.537, 0.714], [0.618, 0.475], [0.657, 0.221], [0.668, 0]]
    carving.loft(detail => curve(crown, detail).map(([h, r]) => circle(r ? 80 * detail : 1, a => {
      const flute = (0.5 + 0.5 * cos(16 * a)) ** 3
      const lobe = r * (1 - 0.05 * r * flute)
      return head(0.935 * lobe * sin(a), h + r * cos(a) * 0.07 - r * r * 0.086 * cos(8 * a), 0.792 * lobe * cos(a) - 0.069)
    })))
    for (const sign of [-1, 1]) {
      // Walk from the occiput around the outer lip, into a sunburst of quills, over the orbital ridge, across the iris and down a drill cut.
      const disc = [[0, -0.31], [0.36, -0.24], [0.48, -0.121], [0.495, -0.044, 0.012], [0.476, 0.035, 0.021], [0.446, 0.068, 0.027], [0.415, 0.042, 0.031], [0.334, -0.024, 0.022], [0.272, -0.037, 0.012], [0.252, -0.021], [0.24, 0.056], [0.223, 0.081], [0.204, 0.092], [0.189, 0.078], [0.18, 0.024], [0.172, 0.019], [0.167, 0.055], [0.142, 0.097], [0.098, 0.125], [0.083, 0.122], [0.076, 0.101], [0.068, 0.015], [0, -0.022]]
      carving.loft(detail => curve(disc, detail).map(([r, d, channel]) => circle(r ? 60 * detail : 1, a => {
        const ray = cos(15 * a + 8 * r)
        const flare = Math.max(0, (r - 0.25) / 0.245)
        const u = r * cos(a) * (1 - 0.18 * flare * Math.max(0, -cos(a))) + flare * sin(a) * 0.066
        const depth = d - channel * ray - flare * 0.15 * u + 0.04 * Math.max(0, sin(a)) * Math.exp(-(((r - 0.21) / 0.046) ** 2))
        const height = sin(a) * r * (1 + flare * (0.16 - 0.24 * sin(a)))
        return head(sign * (0.387 + 0.955 * u + 0.296 * depth), height + 0.038, 0.659 - 0.296 * u + 0.955 * depth)
      })))
      // The brow and the horn are a single rising stroke. Flatten the outer end into a blade.
      carving.loft(detail => samples(19 * detail + 1, i => {
        const t = i / (19 * detail)
        const p = horn(t)
        const scale = (0.77 + 0.46 * sin(t * PI)) * sqrt(1 - t) * (0.62 + 0.38 * Math.min(1, t * 5))
        return circle(t === 0 || t === 1 ? 1 : 16 * detail, a => {
          if (t === 0 || t === 1) {
            return head(p.x * sign, p.y, p.z)
          }
          const r = scale * (1 - 0.115 * cos(4 * a + t * 2))
          const b = r * cos(a)
          const c = r * sin(a)
          return head(sign * (p.x + 0.153 * c - 0.12 * b), p.y + 0.142 * b + 0.073 * c, p.z + 0.222 * c - 0.11 * b - 0.094 * scale)
        })
      }), [5, 11, 15])
    }
    // A false face on the nape, but with its eyes closed. Cut both banks of the lash line in one section so it stays sharp even as the lid narrows.
    for (const sign of [-1, 1]) {
      const lid = [[0, -0.164], [0.225, -0.085], [0.253, 0.016], [0.218, 0.067], [0.164, 0.104], [0.092, 0.132], [0.042, 0.142], [0.009, 0.128], [0, 0.086], [-0.018, 0.123], [-0.039, 0.123], [-0.084, 0.078, 0.031], [-0.183, 0.043, 0.031], [-0.216, -0.054, 0.031]]
      carving.loft(detail => {
        const section = curve(lid, detail, {closed: true})
        return samples(30 * detail + 1, i => {
          const t = i / (30 * detail)
          const a = 0.079 + t * 1.074
          const bow = sin(t * PI)
          const lash = 0.18 * t - 0.217 * bow
          const point = (r: number, y: number) => head(sign * r * sin(a) * 1.18, y, -r * cos(a) - 0.069)
          if (t === 0 || t === 1) {
            return [point(0.797, lash)]
          }
          return section.map(([h, lift, quill]) => {
            const y = lash + h * bow ** 0.718
            return point(0.792 + (lift + quill * cos(10 * PI * t)) * bow ** 0.59 - 0.566 * y * y, y)
          })
        })
      }, [10, 20])
    }
    const drop = [[-0.548, 0, 0.567], [-0.42, 0.052, 0.716], [-0.236, 0.094, 0.832], [-0.042, 0.144, 0.87], [0.094, 0.086, 0.859], [0.245, 0.053, 0.808], [0.418, 0, 0.642]]
    carving.loft(detail => curve(drop, detail).map(([y, r, z]) => circle(r ? 8 * detail : 1, a => head(r * sin(a), y, -z - r * cos(a) * (1.285 + 0.257 * cos(4 * a))))))
    // Bill in horizontal sections. Its dorsal keel doubles back under the chin.
    const bill = [[-0.596, 0.919, 0, 0], [-0.54, 0.955, 0.049, 0.047], [-0.451, 0.958, 0.08, 0.103], [-0.354, 0.932, 0.105, 0.162], [-0.227, 0.867, 0.133, 0.212], [-0.111, 0.807, 0.15, 0.232], [0.008, 0.791, 0.122, 0.184], [0.119, 0.755, 0.093, 0.151], [0.217, 0.646, 0.084, 0.136], [0.352, 0.586, 0, 0]]
    carving.loft(detail => curve(bill, detail).map(([h, z, width, depth]) => circle(width ? 20 * detail : 1, a => head(width * sin(a) * (1 - 0.34 * cos(a)), h, z + depth * cos(a) * (0.93 + 0.07 * cos(4 * a))))), [3])
  }
}
