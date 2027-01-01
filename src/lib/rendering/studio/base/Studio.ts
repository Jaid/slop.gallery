import type {Light, Object3D} from 'three/webgpu'

import registerGt7ToneMapping, {Gt7ToneMapping} from 'gt7-tone-mapping'
import hsl from 'okhsl'
import {AmbientLight, DirectionalLight, Group, HemisphereLight, Scene} from 'three/webgpu'

import DetachedRenderer from './DetachedRenderer.ts'

/** The lights of the Knot billboards: soft light from all round and a warm key from high behind, which rims whatever stands in it. */
export function billboardLights(): Array<Light> {
  const key = new DirectionalLight(hsl.integer(81, 100, 95.4), 2.3)
  key.position.set(-3, 9, -16)
  return [new AmbientLight(hsl.integer(0, 0, 100), 0.45), new HemisphereLight(hsl.integer(258, 100, 93), hsl.integer(72, 20, 48), 1.3), key]
}

/**
 * A neutral studio apart from the world: a detached renderer (see {@link DetachedRenderer}) with a scene of nothing but its lights and a stage, which shows objects of the world on a transparent backdrop, tone mapped like the world.
 *
 * What stands on the stage shares its geometries and materials with the world. three keeps caches per renderer for them, so the gallery’s pipelines, its warmup and its streaming stay untouched, whatever the studio builds.
 * A studio draws only when it is asked to and does one thing at a time, as there is one scene and one stage.
 */
export default abstract class Studio extends DetachedRenderer {
  protected readonly scene = new Scene
  /** what the studio shows, in the middle of its lights */
  protected readonly stage = new Group

  /**
   * @param lights what lights the stage, lights or whatever holds them, the Knot billboards’ lights by default
   */
  constructor(lights: ReadonlyArray<Object3D> = billboardLights()) {
    super({
      antialias: true,
      alpha: true,
    })
    registerGt7ToneMapping(this.renderer)
    this.renderer.toneMapping = Gt7ToneMapping
    this.renderer.setClearColor(0, 0)
    this.scene.add(...lights, this.stage)
  }
}
