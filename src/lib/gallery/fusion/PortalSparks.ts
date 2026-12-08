import {attribute, cameraWorldMatrix, cos, cross, exp, float, max, mix, positionGeometry, select, sin, smoothstep, uniform, uv, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, Color, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'

/** how many sparks spiral into the portal at a time */
const inflowing = 160
/** how many sparks a burst flings out */
const bursting = 220
/** how many times over as many sparks there are, of which {@link PortalSparks.uniforms}’ `amount` shows a share */
export const sparkLayers = 3
const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (i: number, seed: number) => (i * goldenRatio + seed) % 1

/**
 * Glowing sparks around a fusion’s portal, animated entirely on the GPU like the fire’s: a steady stream spiraling into the disc from every side, and a burst flung out in every direction when the result flips out or the portal fizzles.
 * Positions are relative to the portal’s middle, which the mesh’s group stands at. There are {@link sparkLayers} times as many as it shows at an `amount` of 1: every further layer streams and bursts between the ones before, and the sparks beyond the amount shrink to nothing.
 */
export default class PortalSparks extends InstancedMesh<PlaneGeometry, MeshBasicNodeMaterial> {
  readonly uniforms = {
    /** how many sparks show, as a share of {@link inflowing} streaming in and {@link bursting} in a burst, up to {@link sparkLayers}, spread evenly */
    amount: uniform(1),
    /** seconds since the last burst; long ago hides it */
    burst: uniform(10),
    /** how bright the burst is */
    burstStrength: uniform(1),
    clock: uniform(0),
    /** how many of the inflowing sparks glow, 0–1 and beyond */
    energy: uniform(0),
    /** the portal disc’s radius in meters */
    radius: uniform(0),
    rim: uniform(new Color),
    /** how big every spark is, as a share of its own size */
    size: uniform(1),
    swirl: uniform(new Color),
  }

  constructor() {
    const layer = inflowing + bursting
    const count = layer * sparkLayers
    const geometry = new PlaneGeometry(1, 1)
    const seeds = new Float32Array(count * 4)
    const axes = new Float32Array(count * 3)
    // In every layer, the first instances flow in and the rest burst; and which share of the `amount` shows each, the first layer’s whole at 1, each layer’s spread evenly. Both share one attribute: a pipeline binds at most eight vertex buffers, which the quad, the instances’ matrices and these three attributes fill to the last, so another attribute has to share one of them.
    const kinds = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      seeds.set([sequence(i, 0.13), sequence(i * 7, 0.41), sequence(i * 13, 0.71), sequence(i * 3, 0.29)], i * 4)
      const depth = Math.floor(i / layer)
      const bursts = i % layer >= inflowing
      // Fibonacci sphere: inflowing sparks orbit planes with these normals, bursting ones fly along them. Every further layer’s sphere lies between the rows of the ones before.
      const index = bursts ? i % layer - inflowing : i % layer
      const total = bursts ? bursting : inflowing
      const shift = (depth / sparkLayers + 0.5) % 1 - 0.5
      const y = 1 - (index + 0.5 + shift) / total * 2
      const ring = Math.sqrt(1 - y * y)
      const turn = (index + shift) * Math.PI * (3 - Math.sqrt(5))
      axes.set([Math.cos(turn) * ring, y, Math.sin(turn) * ring], i * 3)
      kinds.set([Number(bursts), depth + sequence(index, 0.57)], i * 2)
    }
    geometry.setAttribute('sparkSeed', new InstancedBufferAttribute(seeds, 4))
    geometry.setAttribute('sparkAxis', new InstancedBufferAttribute(axes, 3))
    geometry.setAttribute('sparkKind', new InstancedBufferAttribute(kinds, 2))
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.blending = AdditiveBlending
    material.name = 'fusion-sparks'
    material.mrtNode = new TransparentSpriteOutputsNode
    super(geometry, material, count)
    this.name = 'fusion-sparks'
    const {amount, burst, burstStrength, clock, energy, radius, rim, size, swirl} = this.uniforms
    const seed = attribute<'vec4'>('sparkSeed', 'vec4')
    const axis = attribute<'vec3'>('sparkAxis', 'vec3')
    // Inflowing: each spark spirals from up to three radii out into the disc over its own lifetime, again and again.
    const lifetime = seed.x.mul(1.1).add(0.9)
    const progress = clock.div(lifetime).add(seed.y).fract()
    const distance = seed.z.mul(1.9).add(1.15).mul(float(1).sub(progress).pow(1.4)).add(0.15).mul(radius)
    const spin = seed.y.mul(Math.PI * 2).add(progress.mul(seed.w.mul(6).add(4)))
    const first = cross(axis, vec3(0.31, 0.95, 0.07)).normalize()
    const second = cross(axis, first)
    const inflow = first.mul(cos(spin)).add(second.mul(sin(spin))).mul(distance)
    const inflowGlow = smoothstep(0, 0.12, progress).mul(smoothstep(1, 0.75, progress)).mul(energy)
    const inflowSize = seed.x.mul(0.02).add(0.012).mul(progress.mul(0.6).add(0.6))
    // Bursting: flung out along the axis, slowed by drag and pulled down a little, fading out one after another.
    const age = burst.sub(seed.w.mul(0.08))
    const speed = seed.x.mul(5).add(2)
    const outflow = axis.mul(speed.mul(float(1).sub(exp(age.mul(-2.4)))).div(2.4)).add(vec3(0, age.mul(age).mul(-0.6), 0))
    const fading = float(1).sub(age.div(seed.y.mul(0.8).add(0.9))).clamp(0, 1)
    const burstGlow = select(age.greaterThan(0), fading.mul(fading), float(0)).mul(burstStrength)
    const burstSize = seed.z.mul(0.02).add(0.014)
    const kind = attribute<'vec2'>('sparkKind', 'vec2')
    const isBurst = kind.x.greaterThan(0.5)
    const center = select(isBurst, outflow, inflow)
    // Beyond the amount, a spark shrinks to nothing, so it covers no pixel.
    const shown = select(kind.y.lessThan(amount), float(1), float(0))
    const side = select(isBurst, burstSize, inflowSize).mul(shown).mul(size)
    const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
    const upward = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
    material.positionNode = right.mul(positionGeometry.x).add(upward.mul(positionGeometry.y)).mul(side).add(center)
    const glow = select(isBurst, burstGlow.mul(4), inflowGlow.mul(3))
    material.colorNode = mix(swirl, rim, select(isBurst, seed.y, seed.z)).mul(glow)
    const disc = max(float(1).sub(uv().sub(0.5).length().mul(2)), 0)
    material.opacityNode = disc.mul(disc)
    // The vertex shader places every spark, so the source quad’s bounds say nothing.
    this.frustumCulled = false
  }

  override dispose() {
    this.geometry.dispose()
    this.material.dispose()
    super.dispose()
  }
}
