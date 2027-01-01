import gradientNoise, {signedByte} from './gradientNoise.ts'

/** the texels along the sheets and, where they are finest, across them */
export const [width, height] = [512, 1024]
/** how far it reaches either way before it repeats, in meters */
export const extent = 4.2
/** the largest value of each channel, the smallest being its negative */
export const ranges = [0.65, 0.25] as const

/** The sheets of mica in the cipollino, laid flat, for the shader to fold: how dense they are in red, and how chalky the marble between them is in green. */
export default function mica() {
  const noise = gradientNoise(1843)
  const sheet = (along: number, across: number) => noise(Math.round(along * extent), Math.round(across * extent))
  const [filament, filamentChalk] = [sheet(2.1, 8.3), sheet(2.1, 8.3)]
  const [silk, silkChalk] = [sheet(4.2, 24), sheet(4.2, 24)]
  const pixels = new Uint8Array(width * height * 2)
  for (let i = 0; i < pixels.length; i += 2) {
    const u = i / 2 % width / width
    const v = Math.floor(i / 2 / width) / height
    pixels[i] = signedByte(filament(u, v) * 0.49 + silk(u, v) * 0.235, ranges[0])
    pixels[i + 1] = signedByte(filamentChalk(u, v) * 0.144 + silkChalk(u, v) * 0.135, ranges[1])
  }
  return pixels
}
