import {lerp} from 'math'
import {Vector4} from 'three/webgpu'

/**
 * How the hourglass turns itself over, simulated once: it crouches like a spring, pushes off, flies half a turn and a little more under the pull of the earth, comes down on one edge and rocks from edge to edge until it stands. Lengths are in its own heights, seconds are real.
 */

/** how tall it is, in meters, which tells how fast it falls: anything this small is quick */
const stature = 0.098
export const gravity = 9.81 / stature
/** half its width and its height, those of the plates it stands on */
const wide = 0.275
const high = 0.5
/** the squared distance of a corner from its middle, and its moment of inertia about the middle and about a corner, by its mass */
const corner = wide ** 2 + high ** 2
const inertia = corner / 3
const tipping = inertia + corner
/** how far it can tilt before it falls over */
const brink = Math.atan(wide / high)
/** what an edge coming down flat leaves of the rocking */
const kept = 1 - 1.5 * Math.sin(brink) ** 2
/** how long it gathers itself, how far it shrinks for that and how far it has stretched as its feet leave the shelf */
const crouch = {
  seconds: 0.46,
  squeezed: 0.78,
  stretched: 1.09,
}
/** how high its middle rises over where it left */
const hop = 0.95
/** how far it turns past upright before it touches down, in radians */
const overturned = 0.11
/** how many poses a second are kept */
const rate = 120

/** How high the middle stands over the shelf while its lowest corner touches it, tilted by `tilt` and stretched by `stretch`, which makes it slimmer. */
export const standing = (tilt: number, stretch: number) => high * stretch * Math.abs(Math.cos(tilt)) + wide / Math.sqrt(stretch) * Math.abs(Math.sin(tilt))
/** A spring let go at `from` with the speed `speed`, `t` seconds later. */
function spring(t: number, from: number, speed: number, frequency: number, damping: number) {
  const natural = frequency * Math.PI * 2
  const swinging = natural * Math.sqrt(1 - damping ** 2)
  return Math.exp(-damping * natural * t) * (from * Math.cos(swinging * t) + (speed + damping * natural * from) / swinging * Math.sin(swinging * t))
}
function simulate() {
  const {seconds: gather, squeezed, stretched} = crouch
  const speed = Math.sqrt(2 * gravity * hop)
  // Pushing off evenly from the crouch reaches that speed after so long.
  const push = (stretched - squeezed) / speed
  let spin = 0
  let flight = 0
  const inAir = (t: number) => 1 + spring(t, stretched - 1, 0, 8.5, 0.16)
  // The more it turns while its feet still touch, the less is left for the air.
  for (let i = 0; i < 12; i++) {
    const left = standing(spin * push / 2, stretched)
    const drop = left - standing(overturned, inAir(flight))
    flight = (speed + Math.sqrt(speed ** 2 + 2 * gravity * drop)) / gravity
    spin = (Math.PI + overturned) / (flight + push / 2)
  }
  const touchdown = gather + push + flight
  // On its edge: what the fall does to the turn, by its angular momentum about the corner that struck.
  const arm = high * Math.sin(overturned) - wide * Math.cos(overturned)
  const fall = gravity * flight - speed
  let tilt = overturned
  let rocking = (inertia * spin + arm * fall) / tipping
  let slid = 0
  const step = 1 / (rate * 40)
  const rocks: Array<readonly [tilt: number, slid: number]> = [[tilt, 0]]
  while (rocks.length < 20_000) {
    const before = tilt
    rocking -= Math.sign(tilt) * gravity * Math.sqrt(corner) / tipping * Math.sin(brink - Math.abs(tilt)) * step
    tilt += rocking * step
    // The corner it stands on stays where it is, so the middle goes from side to side.
    slid -= high * (Math.sin(tilt) - Math.sin(before))
    if (tilt * before <= 0) {
      rocking *= kept
      if (Math.abs(rocking) < 0.35) {
        break
      }
    }
    rocks.push([tilt, slid])
  }
  // It ends where it began, so it has to come down that much to the side.
  const aside = -slid
  const resting = 1 / rate + rocks.length * step
  const settled = Math.max(resting, 0.62)
  const poseAt = (t: number) => {
    if (t <= gather) {
      const stretch = squeezed + spring(t, 1 - squeezed, 0, 3.1, 0.5)
      return new Vector4(0, standing(0, stretch) - high, 0, stretch)
    }
    if (t <= gather + push) {
      const u = (t - gather) / push
      const from = squeezed + spring(gather, 1 - squeezed, 0, 3.1, 0.5)
      const stretch = lerp(from, stretched, u ** 2)
      const angle = spin * push / 2 * u ** 2
      return new Vector4(0, standing(angle, stretch) - high, angle, stretch)
    }
    if (t <= touchdown) {
      const flown = t - gather - push
      return new Vector4(aside * flown / flight, standing(spin * push / 2, stretched) + speed * flown - gravity * flown ** 2 / 2 - high, spin * (push / 2 + flown), inAir(flown))
    }
    const since = t - touchdown
    const [lean, side] = rocks[Math.round(since / step)] ?? [0, slid]
    // A tenth of the fall goes into its own spring.
    const stretch = 1 + spring(since, inAir(flight) - 1, -fall * 0.62, 8, 0.24)
    return new Vector4(aside + side, standing(lean, stretch) - high, Math.PI + lean, stretch)
  }
  const poses = Array.from({length: Math.ceil((touchdown + settled) * rate) + 1}, (_, i) => poseAt(i / rate))
  poses.push(new Vector4(0, 0, Math.PI, 1))
  return {
    /** where its middle is, to the right of and over where it stands, how far it has turned counterclockwise and how far it is stretched, `rate` times a second */
    poses,
    rate,
    /** when its feet leave the shelf and when an edge touches down again */
    liftoff: gather + push,
    touchdown,
  }
}
export const leap = simulate()
