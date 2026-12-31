import type {AnalyticLightNode, Light, LightingNode, NodeBuilder} from 'three/webgpu'

import {Lighting, LightsNode, NodeUtils, PointLight} from 'three/webgpu'

import {shadowPool} from '#src/lib/rendering/shadowPool.ts'

import PointLightsNode from './PointLightsNode.ts'
import ShiningLightNode from './ShiningLightNode.ts'

// Uniform arrays have a fixed length per build; the gallery has about 50 shadowless point lights.
const capacity = 128
// Subclasses may need a lighting model of their own.
const batchable = (light: Light): light is PointLight => !light.castShadow && light.constructor === PointLight
/** Whether a light node shades a point or spot light that casts a shadow, whose code costs the most per fragment and which may stay dark for long, like an idle slot of the shadow pool. */
const isDimmable = (node: LightingNode): node is AnalyticLightNode<Light> => {
  const {light} = node as Partial<AnalyticLightNode<Light & {
    isPointLight?: boolean
    isSpotLight?: boolean
  }>>
  return Boolean(light?.castShadow && (light.isPointLight || light.isSpotLight))
}
/** one wrapper per light node, so that every material shares its build */
const shining = new WeakMap<AnalyticLightNode<Light>, ShiningLightNode>
const wrap = (node: AnalyticLightNode<Light>) => new ShiningLightNode(node)

/**
 * Lights materials like {@link LightsNode}, but shades shadowless point lights in one loop through {@link PointLightsNode}, and skips the lighting and shadows of dark shadow-casting point and spot lights through {@link ShiningLightNode}.
 *
 * Batched lights also stay out of the cache key: once the point batch exists it reads its members every frame, so lights can move, mount and unmount without rebuilding any material.
 */
export default class BatchedLightsNode extends LightsNode {
  private readonly own: Array<Light> = []
  private points?: PointLightsNode

  // The batched lights belong to this instance’s uniform arrays, so materials lit by another lights node must not share its builds.
  override customCacheKey() {
    return NodeUtils.hashArray([super.customCacheKey(), this.id, Number(this.points !== undefined)])
  }

  protected ensurePointBatch() {
    this.points ??= new PointLightsNode(capacity, () => this.pointLights())
  }

  override getBuiltinLights() {
    return this.own
  }

  /** the lights the point batch reads every frame */
  protected liveLights(): Iterable<Light> {
    return this.getLights()
  }

  override setLights(lights: Array<Light>) {
    super.setLights(lights)
    this.own.length = 0
    for (const light of lights) {
      if (batchable(light)) {
        this.ensurePointBatch()
      } else {
        this.own.push(light)
      }
    }
    return this
  }

  override setupLightsNode(builder: NodeBuilder) {
    const nodes: Array<LightingNode> = []
    const dimmable: Array<ShiningLightNode> = []
    for (const node of super.setupLightsNode(builder)) {
      if (isDimmable(node)) {
        dimmable.push(shining.getOrInsertComputed(node, wrap))
      } else {
        nodes.push(node)
      }
    }
    if (this.points) {
      nodes.push(this.points)
    }
    // The dimmable lights come last, so what every light needs, like the view direction, is computed before their branches and reused inside: a value a branch computes first only lives inside it, and the code after it computes it again.
    nodes.push(...dimmable)
    return nodes
  }

  private *pointLights() {
    for (const light of this.liveLights()) {
      // A light lent a shadow slot is shaded by the slot instead.
      if (batchable(light) && !shadowPool.isLent(light)) {
        yield light
      }
    }
  }
}

/** Gives every scene a {@link BatchedLightsNode}. */
export class BatchedLighting extends Lighting {
  override createNode(lights: Array<Light> = []) {
    const node = new BatchedLightsNode
    return node.setLights(lights)
  }
}
