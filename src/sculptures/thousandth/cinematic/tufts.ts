import randomOf from '#src/lib/randomOf.ts'

const {abs, floor, PI, sin} = Math

/** how long a tuft of down is, in meters */
export const long = 0.056

/** How high down stands at a place, in tufts along the body toward the tail and around it, of which there are `count`. The tufts reach over the next ones like shingles. */
export default function tufts(along: number, around: number, count: number) {
  const row = floor(along)
  const share = along - row
  const tuft = (of: number) => {
    const across = around + of % 2 / 2
    const index = floor(across)
    const u = 2 * (across - index) - 1
    return {
      depth: 0.7 + 0.6 * randomOf((index + count) % count + 40 * of, 3),
      tip: 0.62 * (1 - u * u) ** 0.8,
      u,
    }
  }
  const over = tuft(row + 1)
  const under = tuft(row)
  const isCovered = share > 1 - over.tip
  const {depth, u} = isCovered ? over : under
  const height = isCovered ? 1 - 0.55 * (share - 1 + over.tip) : 0.66 - 0.55 * (share + under.tip)
  const hairs = 0.1 * abs(sin(PI * 2.5 * u))
  return 0.0023 * depth * (height + hairs - 0.45)
}
