import {abs, cos, float, fract, mix, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'

import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation, {roll} from './base/Inhalation.ts'

const degrees = Math.PI / 180
/** the middle of each of its six wings round the ember, in degrees from the right: two raised over it, two spread level and two lowered under it */
const wings = [55, 125, 8, 172, -42, -138]
/** how many feathers each wing fans out, and how many motes of light drift off them */
const feathers = 12
const motes = 300
/** how wide a wing fans out, in radians */
const fan = 36 * degrees
/** how far along its way the wings beat forward: under Vacuum, as it pinches the ember hardest, just before it snaps open, over which the wings fold */
const beatAt = 0.5

/** Six wings of light unfurl around the ember feather by feather, beat forward, fold around it and dissolve into it, shedding motes of light. */
export default class Seraph extends Inhalation {
  constructor() {
    super('seraph', wings.length * feathers + motes)
    const {age, material, normal, rim, tint} = this
    const feather = this.seeds('feather', index => {
      const mote = index >= wings.length * feathers
      const local = mote ? Math.floor(roll(index, 1) * wings.length * feathers) : index
      return [wings[Math.floor(local / feathers)] * degrees, local % feathers / (feathers - 1), Number(mote), roll(index, 2)]
    })
    const isMote = feather.z
    const k = feather.y
    // The wing unfurls feather by feather from its leading edge, beats forward, then folds round the ember and fades into it.
    const unfurl = smoothstep(k.mul(0.12).add(0.04), k.mul(0.12).add(0.22), age)
    const beat = bell(age.sub(beatAt), 0.07).mul(1.1)
    const fold = smoothstep(0.58, 0.86, age)
    const angle = feather.x.add(k.sub(0.5).mul(fan).mul(unfurl.mul(0.8).add(0.2)).mul(fold.mul(0.6).oneMinus()))
    const outward = this.at(cos(angle), sin(angle), 0)
    const lean = beat.add(fold.mul(1.25))
    const direction = outward.mul(cos(lean)).add(normal.mul(sin(lean)))
    // The feathers along the leading third are the longest.
    const length = float(1).sub(abs(k.sub(0.3)).mul(0.9)).mul(0.85).add(0.3).mul(unfurl).mul(fold.mul(0.75).oneMinus())
    const root = outward.mul(0.14)
    const tip = root.add(direction.mul(length))
    const plume = this.segment(root, tip, float(0.085).mul(unfurl))
    // Motes of light drift out along the feathers.
    const drift = fract(feather.w.add(age.mul(0.9)))
    const mote = this.sprite(root.add(direction.mul(length.mul(drift))).add(this.upward.mul(sin(feather.w.mul(40).add(age.mul(7))).mul(0.03))), feather.w.mul(0.02).add(0.014))
    material.positionNode = mix(plume, mote, isMote)
    const x = uv().x
    const y = uv().y.sub(0.5).mul(2)
    // A shaft down the middle, the vane round it, barbs slanting out from the shaft and a bright edge.
    const vane = sin(x.pow(0.8).mul(Math.PI)).pow(0.6).mul(0.95)
    const inside = smoothstep(vane, vane.sub(0.12), abs(y))
    const shaft = bell(y, 0.05).mul(smoothstep(1, 0.85, x))
    const barbs = bell(fract(x.mul(26).sub(abs(y).mul(5))).sub(0.5), 0.2).mul(0.5).add(0.5)
    const edge = bell(abs(y).sub(vane), 0.06)
    const gold = this.ink(80, 82, 0.42)
    const light = mix(gold, tint.mul(0.5), abs(y).mul(0.8)).mul(inside.mul(barbs).mul(0.7)).add(vec3(1.4, 1.3, 1.1).mul(shaft.mul(0.9))).add(rim.mul(edge.mul(0.8)))
    const p = uv().sub(0.5).mul(2).length()
    const twinkle = sin(age.mul(30).add(feather.w.mul(50))).mul(0.4).add(0.8)
    const moteLight = mix(rim, vec3(1.5), 0.5).mul(bell(p, 0.35).mul(2.6)).mul(twinkle).mul(smoothstep(0, 0.2, drift)).mul(smoothstep(1, 0.7, drift))
    const shown = varying(unfurl.mul(float(1).sub(smoothstep(0.82, 0.99, age))).mul(beat.mul(0.8).add(1)).mul(step(0.001, length)))
    material.colorNode = mix(light, moteLight, isMote).mul(shown)
  }
}
