import type {Node, Vector3Like} from 'three/webgpu'

import {attribute, cos, float, max, mix, normalLocal, positionGeometry, select, sin, smoothstep, texture, uniform, varying, vec2, vec3, viewportSharedTexture} from 'three/tsl'
import {IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial} from 'three/webgpu'

import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import {cameraAt, flat, key, onScreen} from './paint.ts'

/** how many droplets a splash flings up at most */
const count = 26
/** how hard the painting pulls its droplets back, in the eye’s radii per second squared */
const pull = 34
const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (i: number, seed: number) => (i * goldenRatio + seed) % 1

/**
 * Droplets of a painting’s own paint, flung up round the curator’s eye as it breaks the surface and falling back into the picture, as if that were down, each in the color of the painting where it left it, glinting wet.
 * It lies where the surface does, in its space. It draws at a scale of 0 until told, so it compiles its pipeline along with the eye, and not at all once an arrival told it to rest.
 */
export default class PaintDroplets extends InstancedMesh<IcosahedronGeometry, MeshBasicNodeMaterial> {
  readonly uniforms = {
    /** seconds since the splash */
    age: uniform(0),
    /** how large they still are, 0–1 */
    share: uniform(1),
    /** how hard it splashed, which flings the more droplets the farther, 0–1 */
    strength: uniform(0),
  }

  constructor() {
    const geometry = new IcosahedronGeometry(1, 2)
    const seeds = new Float32Array(count * 4)
    for (let index = 0; index < count; index++) {
      seeds.set([sequence(index, 0.13), sequence(index * 7, 0.41), sequence(index * 13, 0.71), index / count], index * 4)
    }
    geometry.setAttribute('dropletSeed', new InstancedBufferAttribute(seeds, 4))
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: true,
      fog: false,
      toneMapped: false,
    })
    material.name = 'gaze-droplets'
    material.mrtNode = new TransparentSpriteOutputsNode
    super(geometry, material, count)
    this.name = 'gaze-droplets'
    const {age, share: left, strength} = this.uniforms
    const seed = attribute<'vec4'>('dropletSeed', 'vec4')
    const angle = seed.x.mul(Math.PI * 2)
    const way = vec2(cos(angle), sin(angle))
    // Each leaves a moment after the one before and flies as long as it takes to fall back in.
    const since = age.sub(seed.y.mul(0.07))
    const rising = mix(float(4.2), float(9.5), seed.z.mul(seed.z)).mul(strength.mul(0.5).add(0.5))
    const lasting = rising.mul(2 / pull)
    const flown = since.clamp(0, lasting)
    const start = seed.y.mul(0.35).add(0.8)
    const away = start.add(flown.mul(seed.y.mul(2.2).add(0.9)))
    const middle = vec3(way.mul(away), rising.mul(flown).sub(flown.mul(flown).mul(pull / 2)))
    const shown = select(since.greaterThan(0).and(since.lessThan(lasting)).and(seed.w.lessThan(strength)), float(1), float(0))
    const share = flown.div(lasting)
    const size = mix(float(0.045), float(0.13), seed.z.mul(seed.x).add(0.1)).mul(smoothstep(0, 0.12, share)).mul(smoothstep(1, 0.88, share)).mul(shown).mul(left)
    // Drawn out along its way while it is fast.
    const drawn = rising.sub(flown.mul(pull)).abs().mul(0.05).add(1)
    material.positionNode = middle.add(positionGeometry.mul(vec3(1, 1, drawn)).mul(size))
    // The paint it is made of, the brighter of two spots of the painting beside where the eye breaks it, so it stands out from a dark one.
    const near = varying(flat(way.mul(start.add(0.9))))
    const far = varying(flat(way.mul(start.add(2.6))))
    const view = viewportSharedTexture(onScreen(near).add(0.5).clamp(0.001, 0.999))
    const paint = max((view as unknown as Node<'vec4'>).rgb, texture(view.value, onScreen(far).add(0.5).clamp(0.001, 0.999)).rgb)
    const light = vec3(...key).normalize()
    const normal = normalLocal.normalize()
    const place = varying(middle)
    const half = light.add(cameraAt().sub(place).normalize()).normalize()
    const shade = normal.dot(light).mul(0.55).add(0.6)
    const glint = normal.dot(half).max(0).pow(40).mul(paint.dot(vec3(0.3, 0.55, 0.15)).mul(1.8).add(0.15))
    material.colorNode = paint.mul(shade).add(glint)
    this.renderOrder = 0.6
    this.frustumCulled = false
    this.castShadow = false
    this.raycast = () => {}
    this.scale.setScalar(0)
  }

  override dispose() {
    this.geometry.dispose()
    this.material.dispose()
    super.dispose()
  }

  /** Shows none. */
  rest() {
    this.visible = false
    this.scale.setScalar(0)
  }

  /** Shows them `age` seconds after a splash as hard as `strength`, 0–1, at `at` on the image, for an eye `radius` meters, `share` of their size. */
  show(at: Vector3Like, radius: number, age: number, strength: number, share: number) {
    if (age <= 0 || age > 1 || share <= 0) {
      return
    }
    this.visible = true
    this.position.copy(at)
    this.scale.setScalar(radius)
    this.uniforms.age.value = age
    this.uniforms.strength.value = strength
    this.uniforms.share.value = share
  }
}
