import gradientNoise, {signedByte} from './gradientNoise.ts'

/** the texels along either side */
export const size = 512
/** how far it reaches along either side before it repeats, in meters */
export const extent = 2.5
/** the largest value of each channel, the smallest being its negative */
export const ranges = [0.06, 0.75, 0.6, 0.2] as const

/** The finer folds and breaks of the cipollino, from 14 cm down to 2 cm: how far the sheets of mica are bent, in meters, in red, how the white spar wanders in green and where it runs dry in blue, and flecks of mica in alpha. */
export default function fractures() {
  const noise = gradientNoise(1841)
  const sheet = (frequency: number) => noise(Math.round(frequency * extent))
  const [bend, wander] = [sheet(7), sheet(7)]
  const [bendCloud, wanderCloud, dryCloud] = [sheet(19), sheet(19), sheet(19)]
  const [fleck, mote] = [sheet(52), sheet(52)]
  const spray = sheet(10.3)
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    const u = i / 4 % size / size
    const v = Math.floor(i / 4 / size) / size
    const [a, b] = [fleck(u, v), mote(u, v)]
    pixels[i] = signedByte(bend(u, v) * 0.046 + bendCloud(u, v) * 0.013 + a * 0.005, ranges[0])
    pixels[i + 1] = signedByte(wander(u, v) * 0.49 + wanderCloud(u, v) * 0.23 + b * 0.12, ranges[1])
    pixels[i + 2] = signedByte(dryCloud(u, v) * 0.47 + b * 0.31, ranges[2])
    pixels[i + 3] = signedByte(spray(u, v) * 0.12 + a * 0.092, ranges[3])
  }
  return pixels
}
