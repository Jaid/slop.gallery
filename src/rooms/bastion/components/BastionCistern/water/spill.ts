import type Water from './Water.ts'
import type {Float, Vector} from './Water.ts'

import {float, positionGeometry, time, uv, vec2, vec3} from 'three/tsl'
import {MeshBasicNodeMaterial} from 'three/webgpu'

import {cisternChannel as course} from '#src/lib/gallery/cistern/cistern.ts'
import {climbDrain} from '#src/lib/gallery/climb.ts'
import moving from '#src/lib/materials/moving.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import {gravity, net} from './Water.ts'

const {bore, length, bottom} = course
export const widthAt = (depth: number) => Math.sqrt(bore ** 2 - Math.max(0, bore - depth) ** 2)

// A whole volume, not a cutout across the culvert. The underside leaves from
// the round invert, compressing against the top as the sheet rolls over and
// thinning into fingers. The top arrives at the middle of the grate.
export function outlet(lip: number, taper: number) {
  const [x, , z] = course.at(length).point
  const across = widthAt(lip)
  const start = bottom(length) + lip
  const landing = Math.sqrt(2 * start / gravity)
  const speed = (climbDrain.center[1] - z) / landing
  const end = Math.sqrt(2 * (start + 0.13) / gravity)
  const geometry = net(16, 40, (u, fall) => {
    const age = end * fall
    const lateral = across * (1 - Math.abs(u - 0.5) * 4)
    const under = u <= 0.5 ? 0 : lip - bore + Math.sqrt(Math.max(0, bore ** 2 - lateral ** 2))
    const distance = speed * age
    const turn = Math.atan(gravity * age / speed) + (u <= 0.5 ? 0 : Math.PI)
    return {
      position: [x - lateral * (1 - taper * fall), start - gravity * age ** 2 / 2 - under * (1 - fall * 0.73), z + distance - under * 0.52 * fall],
      uv: [lateral, length + distance],
      waterBank: [across],
      waterRun: [0, 1],
      waterTilt: [Math.sin(turn), Math.cos(turn)],
    }
  })
  const side = uv().x
  const t = uv().y.sub(length).max(0).div(speed)
  const fall = t.div(landing)
  function pleat(seconds: Float) {
    const folds = side.mul(98).add(seconds.mul(5)).sin().mul(0.7).add(side.mul(219).sub(seconds.mul(3)).sin().mul(0.4))
    const tuck = folds.add(side.mul(57).add(t.sub(seconds).mul(27)).sin().mul(0.48)).mul(fall.smoothstep(0, 0.76)).mul(0.009 + lip * 0.054)
    return vec3(tuck.mul(0.36), tuck, tuck)
  }
  return {
    geometry,
    fall,
    t,
    pleat,
  }
}

/** Broken folds that accelerate over the edge, then break up on the iron. */
export function ribbons(water: Water, {fall, t}: ReturnType<typeof outlet>, air: number) {
  const side = uv().x
  const folds = water.sample(vec2(side.mul(1.9), time.mul(0.31).add(fall.mul(0.18))))
  const seam = vec2(side.add(folds.wave.mul(0.008)), t.sub(time))
  const streak = water.sample(seam.mul(vec2(5.2, 1.65)))
  const fine = water.sample(seam.mul(vec2(10.2, 2.96)).add(streak.wave.mul(0.039)))
  const slope = folds.slope.mul(0.48).add(streak.slope.mul(0.47)).add(fine.slope.mul(0.21))
  const contact = positionGeometry.y.smoothstep(-0.02, 0.047).oneMinus()
  const ribbon = streak.wave.mul(0.6).add(folds.wave).add(fine.wave.mul(0.3))
  const churn = ribbon.add(0.1).smoothstep(0.12, 0.73).mul(fall.add(0.32)).add(fine.bubbles.mul(fall))
  const foam = churn.add(contact.mul(0.46)).mul(air).clamp()
  const opacity = ribbon.smoothstep(-0.64, 0.13).mul(0.49).add(0.44).mul(positionGeometry.y.smoothstep(-0.075, 0).mul(0.74).add(0.26))
  return {
    foam,
    opacity,
    ribbon,
    slope,
  }
}

/** A ragged upwelling just over the bars; stops the grate cutting razor teeth into the spill. */
export function lash(water: Water, lip: number, height: number, tint: Vector) {
  const [cx, cz] = climbDrain.center
  const width = Math.min(0.21, widthAt(lip) * 1.1)
  const mesh = net(7, 32, (u, v) => {
    const lateral = u * 2 - 1
    const bell = 1 - (2 * v - 1) ** 2
    return {
      position: [cx + lateral * width, height * bell * (1 - lateral ** 4) - 0.007, cz + 0.081 - v * 0.17],
      uv: [lateral, v],
    }
  })
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  const u = uv().x
  const v = uv().y
  material.positionNode = moving(seconds => {
    const choppy = u.mul(19).sub(v.mul(6)).add(seconds.mul(21)).sin().add(u.mul(33).add(seconds.mul(13)).sin())
    return positionGeometry.add(vec3(0, choppy.mul(0.21).mul(positionGeometry.y.max(0)), 0))
  })
  const ripple = water.sample(vec2(u.mul(0.97), v.mul(0.63).add(time.mul(0.69))))
  const bubbles = water.sample(vec2(u.mul(1.57), v.add(time.mul(1.75))).add(ripple.wave.mul(0.23)))
  const heightField = ripple.wave.add(bubbles.wave).mul(0.38).add(bubbles.bubbles).add(0.34)
  material.colorNode = tint.mul(heightField.mul(0.82).add(0.34).max(0))
  material.opacityNode = heightField.add(0.04).clamp().mul(float(1).sub(u.pow2())).mul(positionGeometry.y.smoothstep(-0.006, 0.011))
  material.mrtNode = new TransparentSpriteOutputsNode
  water.add('cistern-grate-froth', mesh, material, 2)
}
