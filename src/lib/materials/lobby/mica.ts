import gradientNoise, {signedByte} from './gradientNoise.ts'

/** the texels along the sheets and, where they are finest, across them */
export const [width, height] = [512, 1024]
/** how far it reaches either way before it repeats, in meters */
export const extent = 4.2
/** the largest value of each channel, the smallest being its negative */
export const ranges = [0.65, 0.25, 0.8, 0.8] as const

/** The sheets of mica in the cipollino, laid flat, for the shader to fold: how dense they are in red, how chalky the marble between them is in green, and the thin skins the stone is named for, long ones in blue and finer ones in alpha, each where its value passes zero. */
export default function mica() {
  const noise = gradientNoise(1843)
  const sheet = (along: number, across: number) => noise(Math.round(along * extent), Math.round(across * extent))
  const [filament, filamentChalk] = [sheet(2.1, 8.3), sheet(2.1, 8.3)]
  const [silk, silkChalk] = [sheet(4.2, 24), sheet(4.2, 24)]
  const skin = sheet(1.2, 29)
  const fineSkin = sheet(1.9, 61)
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    const u = i / 4 % width / width
    const v = Math.floor(i / 4 / width) / height
    const values = [
      filament(u, v) * 0.49 + silk(u, v) * 0.235,
      filamentChalk(u, v) * 0.144 + silkChalk(u, v) * 0.135,
      skin(u, v),
      fineSkin(u, v),
    ]
    for (const [channel, value] of values.entries()) {
      pixels[i + channel] = signedByte(value, ranges[channel])
    }
  }
  return pixels
}
