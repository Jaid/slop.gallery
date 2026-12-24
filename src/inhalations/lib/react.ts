import {mulberry32} from 'math/random'
import {Vector3} from 'three/webgpu'

/** a nucleus of the pile */
type Nucleus = {
  at: Vector3
  /** how far into the story a neutron splits it */
  hit: number
  /** the one whose neutron does, itself for the first */
  parent: number
}

const generations = 5
const neutrons = 3
/** The whole chain reaction, worked out once: each nucleus sets off three more, a step farther out each time. */
export function react() {
  const tilt = new Vector3(0.36, 0.8, -0.48)
  const state = mulberry32.create(1938)
  const random = () => mulberry32.sample(state)
  const pile: Array<Nucleus> = [
    {
      at: new Vector3,
      hit: 0.14,
      parent: 0,
    },
  ]
  let from = 0
  for (let generation = 1; generation <= generations; generation++) {
    const to = pile.length
    for (let parent = from; parent < to; parent++) {
      const source = pile[parent]
      const out = source.at.lengthSq() ? source.at.clone().normalize() : new Vector3(0, 0, 1)
      const side = out.clone().cross(tilt).normalize()
      const up = out.clone().cross(side)
      const start = random() * Math.PI * 2
      // Its neutrons leave evenly round the way it came, so the reaction grows to all sides.
      const wide = generation === 1 ? 1.45 : 0.95
      for (let i = 0; i < neutrons; i++) {
        const around = start + (i + 0.4 * random()) * Math.PI * 2 / neutrons
        const open = wide * (0.7 + 0.5 * random())
        const aim = out.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open) * Math.cos(around)).addScaledVector(up, Math.sin(open) * Math.sin(around))
        pile.push({
          at: source.at.clone().addScaledVector(aim, 0.4 - generation * 0.03),
          hit: 0.14 + generation * 0.153 + random() * 0.055,
          parent,
        })
      }
    }
    from = to
  }
  return pile
}

