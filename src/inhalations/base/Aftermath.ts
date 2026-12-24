import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'

import {attribute, smoothstep, uniform} from 'three/tsl'
import {InstancedInterleavedBuffer, InterleavedBufferAttribute} from 'three/webgpu'

import InhalationLayer from './InhalationLayer.ts'

type Seed = readonly [number, number, number, number]

/**
 * What an inhalation leaves behind once the ember has swallowed all of it, in a draw of its own, so it can be made of anything.
 * It comes up in the rush of light through the `swell` and vanishes in a way of its own through the `aftermath`, gone before the first ingredient takes the stage.
 */
export default abstract class Aftermath extends InhalationLayer {
  /** the wall behind the portal and the floor under it, in meters from the portal’s middle */
  protected readonly back = uniform(-1.45)
  protected readonly floor = uniform(-1.8)
  /** 0 while there is only the inhalation, 1 a little before the ember has snapped open */
  protected readonly shown = smoothstep(0.15, 0.75, this.swell)

  protected constructor(title: string, count: number) {
    super(`fusion-portal-aftermath-${title}`, count)
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.back.value = -frame.wall
    this.floor.value = frame.floor - frame.center[1]
  }

  override update(elapsed: number, timing: FusionTiming, radius: number, strength = 1, power = 0) {
    super.update(elapsed, timing, radius, strength, power)
    this.visible &&= this.swell.value > 0
  }

  /** Like `seeds`, for four at once. A pipeline only takes eight vertex buffers, most of which the instances themselves need, so these four share one. Whatever takes a while to `prepare` is only prepared for the first portal of a game. */
  protected woven(name: string, prepare: () => (index: number) => readonly [Seed, Seed, Seed, Seed]) {
    const data = this.laidOut(name, 16, () => {
      const values = prepare()
      return index => values(index).flat()
    })
    const buffer = new InstancedInterleavedBuffer(data, 16)
    const strand = (at: number) => {
      this.geometry.setAttribute(`${name}${at}`, new InterleavedBufferAttribute(buffer, 4, at * 4))
      return attribute<'vec4'>(`${name}${at}`, 'vec4')
    }
    return [strand(0), strand(1), strand(2), strand(3)] as const
  }
}
