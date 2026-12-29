import {mulberry32} from 'math/random'
import {Vector3} from 'three/webgpu'

/** where the airways fork or end */
type Alveolus = {
  at: Vector3
  /** the one it comes from, itself for the first */
  parent: number
  /** how far into the story the breath reaches it */
  reached: number
}

const generations = 5
const forks = 3
/** The airways of a whole lung, worked out once: each fork leads to three more, a step farther out each time. */
export function lungs() {
  const tilt = new Vector3(0.36, 0.8, -0.48)
  const state = mulberry32.create(1938)
  const random = () => mulberry32.sample(state)
  const alveoli: Array<Alveolus> = [
    {
      at: new Vector3,
      reached: 0.14,
      parent: 0,
    },
  ]
  let from = 0
  for (let generation = 1; generation <= generations; generation++) {
    const to = alveoli.length
    for (let parent = from; parent < to; parent++) {
      const source = alveoli[parent]
      const out = source.at.lengthSq() ? source.at.clone().normalize() : new Vector3(0, 0, 1)
      const side = out.clone().cross(tilt).normalize()
      const up = out.clone().cross(side)
      const start = random() * Math.PI * 2
      // The next ones leave evenly round the way it came, so the lung grows to all sides.
      const wide = generation === 1 ? 1.45 : 0.95
      for (let i = 0; i < forks; i++) {
        const around = start + (i + 0.4 * random()) * Math.PI * 2 / forks
        const open = wide * (0.7 + 0.5 * random())
        const aim = out.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open) * Math.cos(around)).addScaledVector(up, Math.sin(open) * Math.sin(around))
        alveoli.push({
          at: source.at.clone().addScaledVector(aim, 0.4 - generation * 0.03),
          reached: 0.14 + generation * 0.153 + random() * 0.055,
          parent,
        })
      }
    }
    from = to
  }
  return alveoli
}

