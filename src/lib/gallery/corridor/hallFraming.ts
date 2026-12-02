import type {PassageSpan} from '../passages/Passage.ts'
import type {PendantMount} from '../pendants/CeilingProbe.ts'

/** Width of a terminal bent along the hall. */
export const terminalDepth = 0.28
/** Depth of the pendant seats below the crown. */
export const seatDepth = 0.26

/** The straight hall, measured in world z. The posts straddle the two special bays rather than slicing a regular grid through the Lodge window. */
export default function hallFraming(span: PassageSpan, crown: number, window: {
  width: number
  z: number
}) {
  const {start: [x, z], from, to} = span
  const north = z + from
  const south = z + to
  const first = north + terminalDepth / 2
  const last = south - terminalDepth / 2
  const middle = (first + last) / 2
  const bayWidth = 3.9
  const windowBay = window.width / 2 + 1.2
  const posts = [first]
  const fillTo = (end: number, singleBay = false) => {
    const begin = posts.at(-1)!
    if (end <= begin) {
      throw new RangeError('The window and middle bays must fit between the two terminal bents.')
    }
    const count = singleBay ? 1 : Math.max(1, Math.round((end - begin) / bayWidth))
    for (let i = 1; i <= count; i++) {
      posts.push(begin + (end - begin) * i / count)
    }
  }
  fillTo(window.z - windowBay)
  fillTo(window.z + windowBay, true)
  fillTo(middle - bayWidth / 2)
  fillTo(middle + bayWidth / 2, true)
  fillTo(last)
  const bays = posts.slice(1).map((end, i) => ({
    north: posts[i],
    south: end,
    ridgeZ: (posts[i] + end) / 2,
    window: posts[i] < window.z && window.z < end,
  }))
  const nearestKey = (at: number) => bays.reduce((best, bay) => (Math.abs(bay.ridgeZ - at) < Math.abs(best.ridgeZ - at) ? bay : best)).ridgeZ
  const mount = (at: number): PendantMount => ({
    anchor: [x, crown - seatDepth, at],
    light: [x, crown - 0.74, at],
    normal: [0, -1, 0],
    drop: 0.74 - seatDepth,
  })
  const lanterns = {
    lantern_north: mount(first),
    lantern_window: mount(window.z),
    lantern_inner: mount(nearestKey((window.z + middle) / 2)),
    lantern_middle: mount(middle),
    lantern_outer: mount(nearestKey((middle + last) / 2)),
    lantern_south: mount(last),
  }
  return {
    north,
    south,
    posts,
    bays,
    lanterns,
  }
}
