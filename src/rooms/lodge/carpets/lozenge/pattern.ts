import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

const {size: [width, depth]} = lodgeInterior.rug
/** the band of the border the diamonds stand in, in meters from the carpet’s edge */
const band = [0.075, 0.25] as const
/** how far the middle of every diamond lies from the carpet’s edge */
const inset = (band[0] + band[1]) / 2
/** how far the diamonds reach across the band from its middle, a little short of the lines on either side */
const reach = (band[1] - band[0]) / 2 - 0.02
/** about how long a diamond is */
const diamondLength = 0.195
/** A chain of whole diamonds between those in the corners, tip to tip. */
const chain = (length: number) => {
  // The corner’s own diamond is as long as it is wide, so it looks the same from both sides of the miter.
  const half = length / 2 - inset - reach
  const count = Math.round(half * 2 / diamondLength)
  return {
    count,
    /** where the chain ends and the corner’s diamond begins, from the middle of the side */
    half,
    period: half * 2 / count,
  }
}
/** how far the medallion reaches from the middle, along x and z */
const medallion = [width / 2 - 0.62, depth / 2 - 0.62] as const
/** the latches on each of the medallion’s four sides */
const latchCount = 13
/** Where the repeats of the lozenge kilim fall, in meters from its middle: a whole number of them fits every side, so none is ever cut. */
const lozengePattern = {
  border: {
    band,
    inset,
    reach,
    /** the sides along x and those along z */
    chains: [chain(width), chain(depth)],
  },
  latches: {
    count: latchCount,
    halfWidth: 0.018,
    period: medallion[0] / latchCount,
  },
  medallion,
} as const
export default lozengePattern
