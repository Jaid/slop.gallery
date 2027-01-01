/** the texels along either side */
export const size = 256
/** how high above the bottom its root lies, in texels */
export const root = 34

/** The little palmette that fits the turn of a frame and opens at the head and the foot of every stalk, as coverage in red: a loaded brush swept along each curve, tapering to a point as it lifts off. */
export default function palmette() {
  const pixels = new Uint8Array(size * size * 4)
  const daub = (x: number, y: number, radius: number) => {
    const cx = size / 2 + x - 0.5
    const cy = root + y - 0.5
    for (let j = Math.floor(cy - radius); j <= cy + radius + 1; j++) {
      for (let i = Math.floor(cx - radius); i <= cx + radius + 1; i++) {
        const distance = Math.hypot(i - cx, j - cy)
        const offset = (j * size + i) * 4
        pixels[offset] = Math.max(pixels[offset], Math.min(255, (radius + 0.5 - distance) * 255))
      }
    }
  }
  const flick = (x: ReadonlyArray<number>, y: ReadonlyArray<number>, width: (t: number) => number) => {
    for (let i = 0; i <= 320; i++) {
      const t = i / 320
      const s = 1 - t
      const cubic = ([a, b, c, d]: ReadonlyArray<number>) => s * s * s * a + 3 * s * t * (s * b + t * c) + t * t * t * d
      daub(cubic(x), cubic(y), width(t))
    }
  }
  daub(0, 0, 16)
  daub(0, 186, 6)
  flick([0, -4, 5, 0], [9, 69, 92, 163], t => 0.6 + 14 * Math.sin(Math.PI * t) ** 2.4)
  for (const sign of [-1, 1]) {
    flick([4, 27, 73, 49].map(x => sign * x), [10, 70, 87, 141], t => 0.5 + 59 * t ** 3 * (1 - t))
    flick([8, 41, 126, 91].map(x => sign * x), [5, 40, 35, 88], t => 1.5 + 2.6 * t)
    flick([91, 73, 54, 74].map(x => sign * x), [88, 112, 80, 73], t => 4 - 3 * t)
    daub(74 * sign, 73, 8)
    daub(53 * sign, 161, 4)
  }
  return pixels
}
