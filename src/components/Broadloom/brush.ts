import noiseTile from '#src/lib/materials/noiseTile.ts'

/** how many threads the tile of {@link brush} is wide, a texel each */
export const threads = 128

/** the noise the pile reads at every scale */
export default function brush() {
  return noiseTile({
    name: 'Carpet brush',
    seed: 'brush',
    size: threads,
  })
}
