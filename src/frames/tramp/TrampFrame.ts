import hsl from 'okhsl'
import {pine, walnut} from 'wood-materials/timbers.ts'

import PortraitFrame, {frameBack, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {fitRepeats} from '../lib/ornaments.ts'

const imageDepth = -0.089
const dark = 0
const light = 1
/** the layers of the stack from the wall up: how far in each one reaches, alternating dark and light woods */
const layers = [
  {
    from: 0,
    to: 0.106,
    z: -0.083,
  },
  {
    from: 0.012,
    to: 0.094,
    z: -0.071,
  },
  {
    from: 0.024,
    to: 0.082,
    z: -0.059,
  },
  {
    from: 0.036,
    to: 0.07,
    z: -0.047,
  },
] as const
/** strips of cigar-box wood stacked into a pyramid, each smaller than the one under it, so every layer shows a ledge of its own */
function stack() {
  const tone = (index: number) => (index % 2 === 0 ? dark : light)
  const profile = FrameProfile.from([-0.005, imageDepth], dark)
    .line(-0.005, layers[0].z)
  // Up the inside of the pyramid, a ledge of each layer and the riser of the next, across its crown, and down its outside the same way.
  for (let index = 0; index < layers.length - 1; index++) {
    profile.line(layers[index + 1].from, layers[index].z, {material: tone(index)})
      .line(layers[index + 1].from, layers[index + 1].z, {material: tone(index + 1)})
  }
  const crown = layers.length - 1
  profile.line(layers[crown].to, layers[crown].z, {material: tone(crown)})
  for (let index = layers.length - 2; index >= 0; index--) {
    profile.line(layers[index + 1].to, layers[index].z, {material: tone(index + 1)})
      .line(layers[index].to, layers[index].z, {material: tone(index)})
  }
  return profile.line(layers[0].to, frameBack, {material: dark}).line(-0.005, frameBack)
}
const profile = stack()
/** The exposed arrises of the four boards, not including the image’s sight edge. */
const arrises = new Map<number, {
  side: number
  z: number
}>(Iterator.concat(
  layers.slice(1).map(layer => [layer.from, {
    side: 1,
    z: layer.z,
  }] as const),
  layers.map(layer => [layer.to, {
    side: -1,
    z: layer.z,
  }] as const),
))
/** The two slopes of a hand-cut V, which is deeper on one side and not quite the same depth every time. */
function chipStations(count: number, member: number) {
  const points: Array<readonly [number, number]> = [[-1, 0]]
  for (let index = 0; index < count; index++) {
    const hand = index * 2.4 + member * 5.3
    const valley = 0.43 + Math.sin(hand) * 0.12
    const depth = 0.83 + Math.cos(hand * 1.7) * 0.17
    points.push([-1 + (index + valley) * 2 / count, depth], [-1 + (index + 1) * 2 / count, 0])
  }
  return points
}

/** The Lodge’s: tramp art, a pyramid of cigar-box strips stacked in alternating woods, every edge chip-carved with notches. */
export default class TrampFrame extends PortraitFrame {
  override readonly description = 'Tramp art, whittled by the fire: strips of cigar-box wood stacked into a pyramid of four layers, alternating dark walnut and pale pine, every edge of every layer chip-carved with V notches by a pocketknife, so the whole frame bristles like a pinecone.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(71, 45, 48)
  override readonly title = 'Tramp art'

  override createGeometry(width: number, height: number) {
    // Keep the cuts sharp even in Cinematic. Balance their pitch across all four sides before cutting any.
    const allowance = layers[2].from + layers[2].to
    const trianglesPerNotch = 4 * (profile.points.length - 1)
    const [across, vertical] = fitRepeats(width + allowance, height + allowance, 0.026, Math.floor((frameTriangleBudget - 2) / (2 * trianglesPerNotch)))
    return assembleFrame([...sweepProfile(profile, width / 2, height / 2, {
      stations: member => chipStations(member % 2 === 0 ? across : vertical, member),
      cut: ({r, z}, depth) => {
        // The lowest board’s outer chips run through to its back, so they also break the silhouette.
        if (r === layers[0].to && z === frameBack) {
          return [r - 0.004 * depth, z]
        }
        const edge = arrises.get(r)
        return edge?.z === z ? [r + edge.side * 0.005 * depth, z - 0.0065 * depth] : [r, z]
      },
    })])
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: walnut,
        roughness: 0.7,
      }),
      new FrameWoodMaterial({
        timber: {
          ...pine,
          color: pine.color.stained(hsl.integer(70, 55, 76)),
          knots: 0,
        },
        roughness: 0.7,
      }),
    ]
  }
}
