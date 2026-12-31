import type {PortalPalette} from './PortalCore.ts'
import type {PortalFrame} from './portalFrame.ts'
import type {Node, Quaternion, Texture, TextureNode} from 'three/webgpu'

import {clamp, smoothstep as ramp, smootherstep} from 'math'
import hsl from 'okhsl'
import {atan, attribute, cameraPosition, cos, cross, dot, float, mix, modelWorldMatrixInverse, mx_noise_float, positionGeometry, sin, smoothstep, sqrt, texture, uniform, varying, vec2, vec3, vec4} from 'three/tsl'
import {Color, CustomBlending, DataTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, SRGBColorSpace, Vector2, Vector3, ZeroFactor} from 'three/webgpu'

import {unpackOkhsl} from '../../color.ts'
import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'
import {drawOrder} from './drawOrder.ts'
import feel from './feel.ts'
import {circling, peeling} from './overture.ts'
import {roll} from './roll.ts'

/** the hung work the paint comes off, as the fusion holds it at the moment */
export type PaintedWork = {
  /** how far in front of the work’s middle its image lies, in meters, as its frame holds it */
  depth: number
  /** of its image, in meters */
  height: number
  image?: Texture
  position: Vector3
  quaternion: Quaternion
  /** where on the image what was thrown into it struck, in meters from its middle */
  struck: readonly [number, number]
  width: number
}

const strokes = 720
/** how many pieces a stroke bends in */
const pieces = 34
/** the radius in meters of the ball the strokes contract to, in whose heart the singularity then tears open */
const ballRadius = 0.1
/** seconds the singularity takes to swallow that ball */
const swallowing = 0.42
/** the strokes’ orbits from the inside out: how many times they go round in {@link circling}, the share of the strokes up to theirs, how far out they are, in meters, and how much longer the strokes draw out there than on their way over, as the slower ones would shrink to dabs */
const orbits = [
  {
    laps: 3,
    upTo: 0.3,
    from: 0.2,
    to: 0.28,
    longer: 1.4,
  },
  {
    laps: 2,
    upTo: 0.72,
    from: 0.26,
    to: 0.37,
    longer: 1.9,
  },
  {
    laps: 1,
    upTo: 1,
    from: 0.35,
    to: 0.5,
    longer: 3,
  },
] as const
const turn = 2 * Math.PI
const blank = new DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1)
blank.colorSpace = SRGBColorSpace
blank.needsUpdate = true
const up = new Vector3(0, 1, 0)
const unit = new Vector3(1, 1, 1)
const inverse = new Matrix4
const outward = new Matrix4
const point = new Vector3
/** The strokes, one piece of canvas each: where on the image they come off, what sets them apart and the orbit they circle on. */
function layOut() {
  const plane = new PlaneGeometry(1, 1, pieces, 1)
  const geometry = new InstancedBufferGeometry
  geometry.setIndex(plane.getIndex())
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.instanceCount = strokes
  const attributes = {
    // Evenly all over the image: from −1 to 1 either way, almost up to its edges.
    spot: (index: number) => [index * (Math.sqrt(5) - 1) / 2 % 1 * 1.92 - 0.96, (index + 0.5) / strokes * 1.92 - 0.96, roll(index, 1), roll(index, 2)],
    dice: (index: number) => [roll(index, 3), roll(index, 4), roll(index, 5), roll(index, 6)],
    orbit(index: number) {
      const share = roll(index, 7)
      const {from, laps, longer, to} = orbits.find(({upTo}) => share < upTo) ?? orbits[2]
      return [laps, from + (to - from) * roll(index, 8), turn * roll(index, 9), longer]
    },
  }
  for (const [name, values] of Object.entries(attributes)) {
    const data = new Float32Array(strokes * 4)
    for (let index = 0; index < strokes; index++) {
      data.set(values(index), index * 4)
    }
    geometry.setAttribute(name, new InstancedBufferAttribute(data, 4))
  }
  return geometry
}

/**
 * What a portal opens in: the hung work’s own paint. Right from the strike, strokes in the colors of the spot they lift off peel off its image in a wave from where it was struck, are whirled over to where the portal will open and circle there, for as long as the portal still loads.
 * Then they contract into a small ball, turning into the fusion’s light, which hits the first beat. The singularity tears open in it and swallows it.
 * It stands in the wall’s frame about the portal’s middle: x along the wall to the right, y up and z out into the room, in meters, so the work hangs a portal’s distance behind it.
 * Everything follows from the seconds since the strike and until the beat alone, so it can be sought back and forth, and circling for {@link circling} seconds longer changes nothing.
 */
export default class Pigment extends Group {
  /** how brightly it shines on the room by now, in candela */
  glow = 0
  readonly mesh: Mesh<InstancedBufferGeometry, MeshBasicNodeMaterial>
  /** how far its light has come from the work to the portal, 0–1 */
  travelled = 0
  /** seconds since the strike */
  private readonly clock = uniform(0)
  /** seconds since the strokes began to contract, negative while they still circle */
  private readonly contracting = uniform(-1)
  /** seconds they contract over */
  private readonly contraction = uniform(1)
  /** the swirl’s hue at its fullest, as the swirl itself is pale */
  private readonly dye = uniform(new Color)
  /** the image’s half width and half height */
  private readonly half = uniform(new Vector2(0.5, 0.5))
  /** from the image’s own space, whose z points out of it, into this one */
  private readonly hung = uniform(new Matrix4)
  /** how white-hot the ball burns */
  private readonly kindled = uniform(0)
  private readonly picture: TextureNode = texture(blank)
  private readonly rim = uniform(new Color)
  private readonly size = uniform(ballRadius)
  /** where the image was struck, from its middle */
  private readonly struck = uniform(new Vector2)
  /** 0 until the singularity opens in the ball, 1 once it has swallowed it */
  private readonly swallowed = uniform(0)
  private readonly swirl = uniform(new Color)

  constructor() {
    super()
    this.name = 'fusion-pigment'
    const material = this.paintStrokes()
    this.mesh = new Mesh(layOut(), material)
    this.mesh.name = 'fusion-portal-pigment'
    // The vertex shader places the strokes, so their bounds say nothing.
    this.mesh.frustumCulled = false
    this.add(this.mesh)
    // It covers no pixel until its portal opens, but draws, so its pipeline compiles ahead.
    this.scale.setScalar(0)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  paint({rim, swirl}: PortalPalette) {
    this.dye.value.setHex(hsl.integer(unpackOkhsl(swirl.getHex())[0], 100, 57))
    this.rim.value.copy(rim)
    this.swirl.value.copy(swirl)
  }

  place({normal}: PortalFrame) {
    this.scale.setScalar(1)
    this.quaternion.setFromAxisAngle(up, Math.atan2(normal[0], normal[2]))
  }

  /** Brings it to `since` seconds after the strike, `elapsed` seconds from the first beat, negative before it. */
  update(since: number, elapsed: number, center: ReadonlyArray<number>, {depth, height, image, position, quaternion, struck, width}: PaintedWork) {
    this.visible = elapsed < swallowing
    if (!this.visible) {
      this.glow = 0
      return
    }
    const {contraction} = feel
    const contracted = clamp(elapsed / contraction + 1, 0, 1)
    const gone = clamp(elapsed / swallowing, 0, 1)
    this.clock.value = since
    this.contracting.value = elapsed + contraction
    this.contraction.value = contraction
    this.swallowed.value = gone
    this.size.value = ballRadius * (1 - gone ** 1.5)
    this.kindled.value = ramp(0.45, 1, contracted) * (1 - gone)
    this.picture.value = image ?? blank
    this.half.value.set(width / 2, height / 2)
    // The wall’s frame about the portal’s middle, into which the work’s pose in the world is taken.
    inverse.compose(point.fromArray(center), this.quaternion, unit).invert()
    this.hung.value.compose(position, quaternion, unit).multiply(outward.makeTranslation(0, 0, depth)).premultiply(inverse)
    // Never on the very edge, where half of what it throws up would be missing.
    this.struck.value.set(clamp(struck[0], -width * 0.3, width * 0.3), clamp(struck[1], -height * 0.3, height * 0.3))
    this.travelled = smootherstep(0.1, 0.9, since / peeling)
    // Paint hardly shines. It lights up as it contracts, until the singularity swallows its light.
    this.glow = (ramp(0, 0.25, since) * (1 + 3.5 * this.travelled) + 20 * contracted ** 3) * (1 - gone)
    // three sorts by the order of the group first.
    this.renderOrder = elapsed < 0 ? drawOrder.pigment : 0
    this.mesh.renderOrder = elapsed < 0 ? 0 : drawOrder.swallowed
  }

  /** The strokes’ material: where each of them is and what it looks like. */
  private paintStrokes() {
    const {clock, contracting, contraction, dye, half, hung, kindled, picture, rim, size, struck, swallowed, swirl} = this
    const spot = attribute<'vec4'>('spot', 'vec4')
    const die = attribute<'vec4'>('dice', 'vec4')
    const orbit = attribute<'vec4'>('orbit', 'vec4')
    const left = spot.xy.mul(half)
    const leaves = left.sub(struck).length().div(half.length()).mul(0.167).add(spot.z.mul(0.0975)).add(0.011)
    const lasts = spot.w.mul(0.09).add(0.39)
    /** seconds the end of a stroke lags behind its head */
    const long = die.x.mul(0.07).add(0.085)
    const from = hung.mul(vec4(left, 0.004, 1)).xyz
    const first = hung.mul(vec4(0, 0, 0, 1)).xyz
    const off = from.xy.sub(first.xy).add(vec2(1e-4, 0))
    const reach = orbit.y
    /** radians a stroke is whirled round on its way over */
    const whirl = die.y.mul(1.4).add(3.3)
    // It joins its orbit where it arrives.
    const heading = atan(off.y, off.x).add(whirl)
    const arrival = vec3(cos(heading), sin(heading), 0)
    const drawn = contracting.div(contraction).clamp(0, 1)
    /** how far the contraction has drawn in what is `lag` seconds behind the head, 0–1: the ends catch up with their heads by the time the ball has formed */
    const drawnIn = (lag: Node<'float'>) => contracting.sub(lag.mul(drawn.oneMinus())).div(contraction).clamp(0, 1)
    /** where a stroke was `lag` seconds ago */
    const path = (lag: Node<'float'>) => {
      const time = clock.sub(lag)
      const flight = time.sub(leaves).div(lasts)
      const going = flight.clamp(0, 1)
      const travel = going.mul(going).mul(float(3).sub(going.mul(2))).pow(1.12)
      // Drawn in and whirled round ever faster, like water down a drain, but only as far as its orbit.
      const close = mix(reach.div(off.length()), float(1), travel.oneMinus().pow(1.25))
      const turned = travel.mul(travel).mul(whirl)
      const [c, s] = [cos(turned), sin(turned)]
      const whirled = vec2(off.x.mul(c).sub(off.y.mul(s)), off.x.mul(s).add(off.y.mul(c))).mul(close)
      const arch = sin(going.mul(Math.PI))
      const sway = vec3(sin(flight.mul(9).add(die.z.mul(turn))), cos(flight.mul(8).add(die.w.mul(turn))), 0).mul(arch).mul(0.035)
      const flown = vec3(whirled.add(first.xy.mul(travel.oneMinus())), from.z.mul(travel.oneMinus())).add(sway).add(vec3(0, 0, arch.mul(die.w).mul(0.12)))
      // Whole laps and whole breaths, so the circling repeats.
      const lap = time.sub(leaves).sub(lasts).div(circling).mul(turn)
      const breath = time.div(circling).mul(turn)
      const pulled = drawnIn(lag)
      const plunge = pulled.pow(3)
      // Every stroke circles on a tilted plane of its own, all of them the same way round, flat enough to leave an open eye, which the ball closes.
      const tilt = mix(die.y.pow(1.3).mul(0.62), die.y.mul(1.15), smoothstep(0.2, 0.9, pulled))
      const lean = vec3(cos(die.z.mul(turn)).mul(tilt), sin(die.z.mul(turn)).mul(tilt), float(1.15).sub(tilt)).normalize()
      const one = cross(lean, vec3(0.3, 0.9, 0.2)).normalize()
      const other = cross(lean, one)
      const joins = atan(dot(arrival, other), dot(arrival, one))
      // It swings out a little before it plunges, and the closer in, the faster it whirls.
      const swing = sin(pulled.mul(1.7).min(1).mul(Math.PI)).mul(0.16).add(1)
      const spinning = pulled.pow(2.4).mul(5).add(contracting.sub(contraction).max(0).mul(24))
      const angle = joins.add(lap.mul(orbit.x)).add(spinning)
      const wide = mix(reach.mul(swing).mul(sin(breath.add(orbit.z)).mul(0.1).add(1)), size.mul(sqrt(die.x).mul(0.34).add(0.7)), plunge)
      const weave = lean.mul(sin(breath.add(orbit.z.mul(3))).mul(reach).mul(0.1).mul(plunge.oneMinus()))
      const wound = one.mul(cos(angle)).add(other.mul(sin(angle))).mul(wide).add(weave)
      return {
        at: mix(flown, wound, smoothstep(0.6, 1, flight)),
        flight,
      }
    }
    const across = positionGeometry.y
    const arrived = smoothstep(0.7, 1.1, clock.sub(leaves).div(lasts)).mul(drawn.oneMinus())
    const behind = long.mul(mix(float(1), orbit.w, arrived)).mul(positionGeometry.x.add(0.5).oneMinus())
    const {at, flight} = path(behind)
    const here = at.toVar()
    const next = path(behind.sub(0.005)).at
    const pulled = drawnIn(behind)
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
    const side = cross(next.sub(here), here.sub(eye))
    const lifted = smoothstep(-0.01, 0.1, flight)
    const ends = smoothstep(0, 0.14, positionGeometry.x.add(0.5)).mul(smoothstep(0.5, 0.36, positionGeometry.x))
    const spread = mix(mix(float(1), float(0.78), smoothstep(0.7, 1.1, flight)), float(0.8), pulled.mul(pulled))
    const width = spot.w.mul(0.02).add(0.014).mul(spread).mul(ends.sqrt()).mul(lifted)
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      side: DoubleSide,
      forceSinglePass: true,
    })
    material.name = 'fusion-pigment'
    // Premultiplied, so it covers the view and shines on top of it at once.
    material.blending = CustomBlending
    material.blendSrc = OneFactor
    material.blendDst = OneMinusSrcAlphaFactor
    material.blendSrcAlpha = ZeroFactor
    material.blendDstAlpha = OneFactor
    material.mrtNode = new TransparentSpriteOutputsNode
    material.positionNode = here.add(side.div(side.length().max(1e-6)).mul(across.mul(width)))
    // The bristles pick the paint up side by side, a hair’s breadth apart.
    const bristle = varying(across)
    const along = varying(positionGeometry.x)
    const picked = varying(spot.xy.mul(0.5).add(0.5))
    const paint = (picture.sample(picked.add(vec2(bristle.mul(0.05), along.mul(0.03))).clamp(0.01, 0.99)) as unknown as Node<'vec4'>).rgb
    const streaks = mx_noise_float(vec3(bristle.mul(9), along.mul(2.2), varying(die.z.mul(40)))).mul(0.5).add(0.5)
    const body = smoothstep(0.5, 0.36, bristle.abs()).mul(smoothstep(0.16, 0.42, streaks.add(smoothstep(0.5, 0.2, bristle.abs()).mul(0.24))))
    // It stays paint while it circles and turns into light as it contracts.
    const lit = varying(mix(smoothstep(0.7, 1.1, flight).mul(0.05), float(0.94), smoothstep(0.1, 0.9, pulled)))
    const luma = paint.dot(vec3(0.3, 0.59, 0.11))
    const wet = streaks.sub(0.5).mul(0.5).add(1)
    // As light it is deep where the paint was dark and nearly white where it was light, the brighter the more it faces the eye.
    const outside = varying(here.div(here.length().max(1e-3)))
    const front = outside.dot(eye.sub(varying(here)).normalize()).toVar()
    const facing = front.clamp(0, 1)
    const shine = mix(dye.mul(0.24), mix(mix(dye, swirl, 0.3), rim, luma.mul(luma).mul(luma).mul(0.6)), luma.mul(1.3).clamp(0, 1)).mul(facing.mul(0.75).add(0.45))
    // On its way in, it glows out of itself, ever brighter the farther it has come.
    const ablaze = mix(dye, rim, luma.mul(luma).mul(0.4)).mul(varying(pulled.mul(pulled))).mul(kindled.oneMinus().mul(0.55).add(0.3))
    const color = mix(paint.mul(1.08), shine, lit).add(ablaze).mul(wet).add(rim.mul(smoothstep(0.72, 0.95, streaks)).mul(lit.oneMinus()).mul(0.14))
    const cover = body.mul(varying(ends.mul(lifted))).mul(swallowed.oneMinus()).mul(0.94).mul(mix(float(1), smoothstep(-0.25, 0.12, front), lit))
    material.colorNode = color.add(mix(swirl, rim, 0.5).mul(kindled).mul(lit).mul(facing.pow(3)).mul(1.5)).mul(cover)
    material.opacityNode = cover
    return material
  }
}
