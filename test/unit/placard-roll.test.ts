import {expect, test} from 'bun:test'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import PlacardRoll, {placardClearance, placardLandings, placardMiddle, placardQuarters, placardRoll} from '../../src/lib/gallery/PlacardRoll.ts'
import portraitLabel from '../../src/lib/gallery/portraitLabel.ts'
import {hangingOffset} from '../../src/lib/placement/wallGeometry.ts'

/** a blank card growing into one with a long title over a byline */
const blank = {
  width: 0.6,
  height: 0.14,
}
const written = {
  width: 1.4,
  height: 0.2,
}
const play = (delta: number) => {
  const roll = new PlacardRoll(blank, written)
  const frames: Array<{
    angle: number
    height: number
    lift: number
    rise: number
    turned: boolean
    width: number
  }> = []
  while (roll.update(delta)) {
    frames.push({
      angle: roll.angle,
      height: roll.height,
      lift: roll.lift,
      rise: roll.rise,
      turned: roll.turned,
      width: roll.width,
    })
  }
  return {
    roll,
    frames,
  }
}
test('a placard winds up, rolls its turns past the last and back and comes to rest where it hangs', () => {
  const {roll, frames} = play(1 / 60)
  const total = placardRoll.turns * 2 * Math.PI
  expect(roll.running).toBe(false)
  expect(roll.angle).toBeCloseTo(total, 9)
  expect(roll.lift).toBe(0)
  expect(roll.rise).toBe(0)
  expect(roll.tilt).toBe(0)
  expect(Math.min(...frames.map(frame => frame.angle))).toBeCloseTo(-placardRoll.windup.angle, 2)
  expect(Math.max(...frames.map(frame => frame.angle))).toBeGreaterThan(total + 0.1)
  expect(frames.length).toBeCloseTo(placardRoll.duration * 60, -1)
})
test('the flick flings it off its wall and it bounces back once', () => {
  const {frames} = play(1 / 240)
  const lifts = frames.map(frame => frame.lift)
  expect(Math.max(...lifts)).toBeCloseTo(placardRoll.fling.height, 2)
  let landed = lifts.indexOf(Math.max(...lifts))
  while (lifts[landed + 1] < lifts[landed]) {
    landed++
  }
  expect(lifts[landed]).toBeLessThan(0.01)
  expect(Math.max(...lifts.slice(landed))).toBeCloseTo(placardRoll.fling.height * placardRoll.fling.restitution ** 2, 2)
})
test('the new text goes on while the face points to the wall', () => {
  for (const rate of [30, 60, 144, 240]) {
    const {frames} = play(1 / rate)
    const swap = frames.findIndex(frame => frame.turned)
    expect(swap).toBeGreaterThan(0)
    expect(Math.cos(frames[swap].angle)).toBeLessThan(-0.5)
    // It turned to the wall for the last time: once the face comes round to the viewer, it stays.
    const after = frames.slice(swap)
    const facing = after.findIndex(frame => Math.cos(frame.angle) > 0)
    expect(after.every(frame => frame.turned)).toBe(true)
    expect(after.slice(facing).every(frame => Math.cos(frame.angle) > 0)).toBe(true)
  }
})
test('no edge of a rolling placard reaches its wall', () => {
  const {frames} = play(1 / 240)
  for (const {angle, height, lift} of frames) {
    expect(lift).toBeGreaterThanOrEqual(placardClearance(angle, height))
  }
  expect(Math.max(...frames.map(frame => placardClearance(frame.angle, frame.height)))).toBeGreaterThan(0)
})
test('a hung placard’s back stays 2 cm off the face of its wall, as the backs of the frames, and rests there without lifting', () => {
  const back = placardMiddle - portraitLabel.depth / 2
  expect(back - (wallFace - hangingOffset)).toBeCloseTo(0.02, 9)
  expect(back).toBeCloseTo(frameBack, 9)
  expect(placardClearance(0, portraitLabel.height)).toBe(0)
})
test('it changes from its old size to its new one along the spin, nearly done once the new text goes on, and rests at exactly the new one', () => {
  const {roll, frames} = play(1 / 240)
  expect(roll.width).toBe(written.width)
  expect(roll.height).toBe(written.height)
  // It winds up at its old size.
  expect(frames[0].width).toBe(blank.width)
  expect(frames[0].height).toBe(blank.height)
  for (const [index, frame] of frames.entries()) {
    const before = frames[index - 1] ?? frame
    expect(frame.width).toBeGreaterThanOrEqual(before.width)
    expect(frame.height).toBeGreaterThanOrEqual(before.height)
    expect(frame.width).toBeLessThanOrEqual(written.width)
  }
  const swap = frames.find(frame => frame.turned)!
  expect((swap.width - blank.width) / (written.width - blank.width)).toBeGreaterThan(0.9)
  expect((swap.height - blank.height) / (written.height - blank.height)).toBeGreaterThan(0.9)
  const shrinking = new PlacardRoll(written, blank)
  while (shrinking.update(1 / 60)) {
    expect(shrinking.width).toBeGreaterThanOrEqual(blank.width)
  }
  expect(shrinking.width).toBe(blank.width)
  expect(shrinking.height).toBe(blank.height)
})
test('its quarter turns and landings are where the stepped roll passes them', () => {
  const step = 1 / 4000
  const {frames} = play(step)
  const quarters = placardQuarters()
  expect(quarters).toHaveLength(placardRoll.turns * 4)
  for (const [index, quarter] of quarters.entries()) {
    const mark = (index + 1) * Math.PI / 2
    const frame = frames.findIndex(candidate => candidate.angle >= mark)
    expect(Math.abs((frame + 1) * step - quarter.time)).toBeLessThan(2 * step)
    const speed = (frames[frame].angle - frames[frame - 1].angle) / step
    expect(quarter.speed).toBeCloseTo(speed, 0)
  }
  // The text goes on as its face points to the wall for the last time, at the tenth quarter turn.
  const turned = frames.findIndex(frame => frame.turned)
  expect(Math.abs((turned + 1) * step - quarters[9].time)).toBeLessThan(2 * step)
  // Where it touches its wall by the fling alone, which its hop follows; it may still stand off the wall there so as not to tip an edge into it.
  const hops = frames.map(frame => frame.rise)
  const lowest = (from: number, to: number) => {
    const window = hops.slice(Math.round(from / step), Math.round(to / step))
    return (hops.indexOf(Math.min(...window), Math.round(from / step)) + 1) * step
  }
  const {bounce, slam} = placardLandings
  expect(slam).toBeLessThan(bounce)
  expect(Math.abs(lowest(slam - 0.05, slam + 0.05) - slam)).toBeLessThan(0.005)
  expect(Math.abs(lowest(bounce - 0.05, bounce + 0.05) - bounce)).toBeLessThan(0.005)
})
