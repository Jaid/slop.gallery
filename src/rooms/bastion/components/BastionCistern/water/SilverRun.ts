import {time, vec2, vec3} from 'three/tsl'

import {bank, below, bottom, channel, current, radius, rings, s, strike, sump, x} from './channel.ts'
import jet, {radial, silver} from './jet.ts'
import {lash} from './spill.ts'
import spray, {splash} from './spray.ts'
import Water, {fillLight, gravity, peak} from './Water.ts'

const fill = {
  air: 0.62,
  depth: 0.113,
  lip: 0.044,
  taper: 0.36,
}
const y = bottom(strike) + fill.depth
const body = vec3(0.026, 0.089, 0.082)
const rippleHeight = (seconds: typeof s) => radius.mul(48).sub(seconds.mul(20)).sin().mul(radius.mul(-4).exp()).mul(0.014)
  .add(s.mul(13).sub(seconds.mul(7.5)).add(x.mul(9)).sin().mul(0.0026))

/** A living silver thread, clear through the neck, pulling apart as it falls. */
export default class SilverRun extends Water {
  constructor() {
    super()
    const speed = 1.18
    const stream = jet(this, {
      speed,
      y,
    }, 12, 72, (p, t) => 0.036 * Math.sqrt(speed / (speed + gravity * t)) * (1 + p ** 3 * 0.88))
    const {material, fold, grain, fine, turn, r, edge, progress} = stream
    stream.animate(emitted => {
      const twist = turn.mul(3).add(emitted.mul(28)).sin().mul(0.19)
      const swell = emitted.mul(36).cos().mul(0.115).add(emitted.mul(85).sin().mul(0.099))
      const wobble = vec2(emitted.mul(13).sin(), emitted.mul(22).cos()).mul(progress.pow2()).mul(0.011)
      return radial.mul(r).mul(twist.add(swell)).add(wobble)
    })
    const froth = fold.wave.add(grain.wave).mul(0.32).add(progress.pow2().mul(0.34)).add(fine.bubbles.mul(0.32)).clamp()
    const tears = grain.wave.add(fold.wave).add(fine.wave.mul(0.35)).add(progress.pow2().oneMinus()).smoothstep(-0.74, -0.07)
    material.colorNode = silver(stream, froth, vec3(0.037, 0.079, 0.097))
    material.opacityNode = edge.mul(0.34).add(froth.mul(0.36)).add(0.52).clamp().mul(tears).mul(progress.smoothstep(0.985, 1).oneMinus())
    splash(this, y, 0.017, 0.095, 0.122, vec3(0.31, 0.43, 0.45).mul(fillLight))
    spray(this, {
      y,
      radius: 0.059,
      height: 0.211,
      count: 127,
      size: 0.0054,
    }, vec3(0.61, 0.83, 0.95).mul(fillLight))
    this.race()
    lash(this, fill.lip, 0.031, vec3(0.67, 0.64, 0.49))
    spray(this, {
      y: -0.004,
      radius: 0.099,
      height: 0.099,
      count: 94,
      size: 0.0051,
      drain: true,
    }, vec3(1.15, 1.05, 0.79))
    sump(this, body, vec3(0.044, 0.077, 0.091), 0.84)
  }

  private race() {
    const {push, wash, path, curl, fleck} = current(this, 0.49)
    const ripple = radius.add(push.wave.mul(0.013)).sub(below.mul(0.22))
    const waves = rings(ripple, time.mul(31), 89, 0.42).mul(0.26)
      .add(rings(radius.add(wash.wave.mul(0.011)), time.mul(21), 53, 0.36).mul(0.14))
    const boil = radius.mul(-9.8).exp()
    const slope = waves.add(push.slope.mul(0.19)).add(wash.slope.yx.mul(0.16)).add(curl.slope.mul(boil.add(0.18))).add(fleck.slope.mul(boil.mul(0.5).add(0.047)))
    // Air trapped below the strike, a lace of bubbles escaping it and a few
    // long, unraveling strings drifting downstream between the reflections.
    const wake = peak(x.add(push.wave.mul(0.065)), 0.096).mul(below.max(0).mul(-1.6).exp()).mul(below.smoothstep(-0.06, 0.17))
    const eddy = this.sample(path.mul(vec2(5.1, 0.98)).add(curl.wave.mul(0.052)))
    const tiny = this.sample(path.mul(2.3).add(eddy.slope.mul(0.025))).bubbles
    const threads = eddy.wave.add(push.wave.mul(0.4)).add(fleck.wave.mul(0.29)).smoothstep(0.31, 0.8)
    const air = tiny.add(fleck.bubbles.mul(0.71)).add(threads.mul(0.52))
    const foam = air.mul(boil.mul(1.8).add(wake.mul(0.65)).add(threads.mul(0.32)).add(0.023))
      .add(peak(radius.add(fleck.wave.mul(0.03)), 0.065).mul(0.64)).add(peak(bank, 0.014).mul(air).mul(0.69))
    const web = peak(push.wave.add(wash.wave).add(curl.wave.mul(0.34)), 0.108).mul(0.58).add(curl.wave.mul(0.31)).add(0.62)
    const glow = vec3(0.005, 0.023, 0.021).mul(web).add(vec3(0.036, 0.084, 0.088).mul(boil))
    channel(this, fill, rippleHeight, {
      body,
      foam,
      glow: glow.mul(fillLight),
      slope,
      spillLight: (_, churn) => body.mul(0.35).add(vec3(0.075, 0.107, 0.115).mul(churn)),
      opacity: bank.smoothstep(0, 0.13).mul(-0.18).add(0.96),
    })
  }
}
