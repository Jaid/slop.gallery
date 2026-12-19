import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, atan, cos, float, fract, max, mix, sign, sin, smoothstep, sqrt, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** each hoop: the direction on the screen of the axle it tumbles about, in radians, and how fast it tumbles, in radians per second, every other the other way */
const hoops = [[0.3, 5.6], [1.5, -4.3], [2.6, 3.5], [0.9, -2.7]] as const
/** half the width of a hoop’s band, in radii */
const band = 0.06
/** the thinnest a hoop shows edge on, in radii */
const thinnest = 0.018
/** how many marks are engraved round a hoop */
const marks = 36

/** Four nested hoops tumble about the portal like a gyroscope’s gimbals, each on an axle of its own: flat bands that pass in front of the portal and behind it, flashing as they face you. */
export default class ArmillaryRing extends PortalRing {
  readonly description = 'Four nested hoops lift off the rim and tumble about the portal like the gimbals of a gyroscope, each on an axle of its own: flat engraved bands that pass in front of the portal and behind it, flash as they face you and carry a jewel racing round, until they fall flat and sink back into the rim.'
  readonly id = 'armillary'
  readonly lifetime = 1.3
  /** for its outermost hoop */
  override readonly pace = 0.9
  override readonly reach = 1.25
  readonly title = 'Armillary'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, the hoops fall flat and sink back into the rim.
    const ending = this.ending(inputs)
    const out = this.travelled(inputs).mul(float(1).sub(ending.mul(0.9)))
    const x = cos(angle).mul(rho)
    const y = sin(angle).mul(rho)
    let light: Node<'vec3'> = vec3(0)
    for (const [index, [axle, pace]] of hoops.entries()) {
      const radius = out.mul(0.3 + index * 0.23).add(1.05)
      // It lies flat on the screen as it leaves the rim and tumbles about its axle from there.
      const tumbled = age.mul(pace).mul(float(1).sub(ending))
      const facing = cos(tumbled)
      // Never quite edge on, where the plane it lies in would vanish.
      const depth = sign(facing).mul(max(abs(facing), 0.07))
      const leanX = sin(tumbled).mul(Math.cos(axle)).div(depth)
      const leanY = sin(tumbled).mul(Math.sin(axle)).div(depth)
      /** how far the hoop’s plane lies toward the viewer here */
      const z = x.mul(leanX).add(y.mul(leanY)).negate()
      const distance = sqrt(x.mul(x).add(y.mul(y)).add(z.mul(z)))
      /** how fast the distance within the plane changes across the screen, which is how much the plane is foreshortened here */
      const steep = vec2(x.sub(leanX.mul(z)), y.sub(leanY.mul(z))).div(distance.max(1e-4)).length().max(1e-4)
      const off = abs(distance.sub(radius)).div(steep)
      const width = max(float(band).div(steep), thinnest)
      const hoop = smoothstep(width, width.mul(0.6), off)
      // Round the hoop, from its axle, for its marks and its jewel.
      const round = atan(x.mul(Math.cos(axle)).add(y.mul(Math.sin(axle))).mul(facing).sub(z.mul(sin(tumbled))), y.mul(Math.cos(axle)).sub(x.mul(Math.sin(axle))))
      const mark = bell(fract(round.div(turn).mul(marks)).sub(0.5), 0.16).mul(step(distance, radius))
      const lap = fract(round.sub(clock.mul(2.2 - index * 0.35)).div(turn).add(0.5)).sub(0.5).mul(turn).mul(radius)
      const jewel = bell(vec2(lap, distance.sub(radius)).length(), 0.075)
      // The half behind the portal is dimmer and hidden by its disc.
      const front = step(0, z)
      const shown = mix(float(0.4).mul(smoothstep(0.97, 1.03, rho)), 1, front)
      const flash = abs(facing).pow(8).mul(1.3).add(0.75)
      const metal = mix(rim, swirl, index / (hoops.length - 1)).mul(hoop.mul(flash).mul(float(1).sub(mark.mul(0.55))))
      light = light.add(metal.mul(1.15).add(vec3(1, 0.95, 0.85).mul(jewel.mul(3))).mul(shown))
    }
    return light.mul(smoothstep(0, 0.05, age)).mul(this.left(inputs, 0.8)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
