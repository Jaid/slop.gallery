import {damaskMotif, damaskRepeat} from '../../damask/motif.ts'
import {byte} from '../../vesper/packSlopes.ts'

/** the texels of the die, which shows the right half of one column and the left half of the next, dropped by half a repeat; the rest of the wall are its mirror images */
export const [width, height] = [384, 1104]
/** how far the distances in its first channel reach either way, in meters */
export const reach = 0.006

const {beads, heart, scroll, seeds, sprig, stem, veins} = damaskMotif
const [repeatWidth, repeatHeight] = damaskRepeat.size
const pitch = repeatWidth / 2
const unit = damaskRepeat.scale
const around = (value: number, period: number) => value - Math.round(value / period) * period
/** Pointed leaves with what every texel would work out again, and the vein along each. */
const sprout = (leaves: typeof damaskMotif.leaves) => leaves.map(([[x, y], length, breadth, angle]) => ({
  x,
  y,
  cos: Math.cos(angle),
  sin: Math.sin(angle),
  radius: (length * length + breadth * breadth) / (2 * breadth),
  breadth,
  vein: length * veins.length,
}))
const leaves = sprout(damaskMotif.leaves)
const petals = sprout(sprig.leaves)
const facing = [Math.cos(scroll.facing), Math.sin(scroll.facing)] as const
/** How far a point of the wall is from the gilding, negative on it, in meters: `x` from the middle of a column that doesn’t drop, `y` up. */
export function damaskAt(x: number, y: number) {
  const column = Math.round(x / pitch)
  let distance = Infinity
  for (let i = column - 1; i <= column + 1; i++) {
    const across = (x - i * pitch) / unit
    // Farther out than its leaves reach, a motif leaves the distance at its limit.
    if (Math.abs(across) > 1.05) {
      continue
    }
    const up = y + Math.abs(i % 2) * repeatHeight / 2
    distance = Math.min(distance, motif(across, around(up - repeatHeight / 2, repeatHeight) / unit))
    if (i === column) {
      distance = Math.min(distance, flower(across, around(up, repeatHeight) / unit))
    }
  }
  return distance * unit
}
/**
 * One die of the damask’s whole print: in red, how far each texel is from the edge of the gilding, seeds and veins included, for edges that stay crisp however near one stands, and in green how much of the texel is gilded, which the mip chain averages into what is left of the print in the distance.
 */
export default function damaskDie() {
  const pixels = new Uint8Array(width * height * 2)
  const dx = pitch / width
  const dy = repeatHeight / height
  // Mirrored and half a repeat higher, the print is the same, so the lower half is all there is to work out, with a texel more on every side for the slopes.
  const half = height / 2
  const stride = width + 2
  const print = new Float32Array(stride * (half + 2))
  for (let i = 0; i < print.length; i++) {
    print[i] = damaskAt((i % stride - 0.5) * dx, (Math.floor(i / stride) - 0.5) * dy)
  }
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y + 1) * stride + x + 1
      // Some of the drawing’s fields grow a little faster or slower than the distance they stand for.
      const slope = Math.hypot((print[at + 1] - print[at - 1]) / (2 * dx), (print[at + stride] - print[at - stride]) / (2 * dy))
      const distance = print[at] / Math.max(slope, 0.6)
      for (const i of [y * width + x, (y + half) * width + width - 1 - x]) {
        pixels[i * 2] = byte(128 + distance * 127 / reach)
        pixels[i * 2 + 1] = byte((0.5 - distance / dx) * 255)
      }
    }
  }
  return pixels
}
/** How far the point is from the gilding of a motif, negative on it, in motif units, the way `DamaskWallpaperMaterial` draws it: the silhouette with the seeds and the veins cut back out. */
function motif(px: number, y: number) {
  const x = Math.abs(px)
  const pomegranate = (Math.hypot((x - heart.center[0]) / heart.radius[0], (y - heart.center[1]) / heart.radius[1]) - 1) * heart.radius[0]
  const rise = (y - stem.center[1]) / stem.taper[0]
  const taper = 1 - stem.taper[1] * Math.min(1, rise * rise)
  const branch = Math.max(Math.abs(Math.hypot(x - stem.center[0], y - stem.center[1]) - stem.radius) - taper * stem.width, Math.abs(y - stem.center[1]) - stem.reach)
  const cx = x - scroll.center[0]
  const cy = y - scroll.center[1]
  const curl = Math.max(Math.abs(Math.hypot(cx, cy) - scroll.radius) - scroll.width, -cx * facing[0] - cy * facing[1])
  let shape = Math.min(pomegranate, branch, curl)
  for (const [center, radius] of beads) {
    shape = Math.min(shape, Math.hypot(x - center[0], y - center[1]) - radius)
  }
  const lattice = Math.min(Math.abs(around(x + y, seeds.pitch)), Math.abs(around(x - y, seeds.pitch))) - seeds.width
  let cuts = Math.max(lattice, pomegranate + seeds.inset)
  for (const leaf of leaves) {
    const along = (x - leaf.x) * leaf.cos + (y - leaf.y) * leaf.sin
    const across = Math.abs((y - leaf.y) * leaf.cos - (x - leaf.x) * leaf.sin)
    shape = Math.min(shape, Math.hypot(along, across + leaf.radius - leaf.breadth) - leaf.radius)
    cuts = Math.min(cuts, Math.max(across - veins.width, Math.abs(along + veins.shift) - leaf.vein))
  }
  return Math.max(shape, -cuts)
}
/** The same for the sprig between two motifs. */
function flower(px: number, py: number) {
  const x = Math.abs(px)
  const y = Math.abs(py)
  let shape = Infinity
  for (const petal of petals) {
    const along = (x - petal.x) * petal.cos + (y - petal.y) * petal.sin
    const across = Math.abs((y - petal.y) * petal.cos - (x - petal.x) * petal.sin)
    shape = Math.min(shape, Math.hypot(along, across + petal.radius - petal.breadth) - petal.radius)
  }
  const center = Math.hypot(x, y)
  return Math.min(Math.max(shape, sprig.gap - center), center - sprig.heart)
}
