import type {Grip} from './grip.ts'
import type SnappedTether from './SnappedTether.ts'
import type {Node} from 'three/webgpu'

import {float, int, mix, mx_noise_float, positionGeometry, smoothstep, uniform, uniformArray, uv, varying, vec3} from 'three/tsl'
import {Group, Mesh, PlaneGeometry, Vector3, Vector4} from 'three/webgpu'

import {drawOrder} from './drawOrder.ts'
import {beside, unhidden} from './ribbonDepth.ts'
import {alongWith} from './roomBend.ts'
import {dissolved, dissolving, tailGlow} from './snap.ts'
import {nodes} from './SnappedTether.ts'
import {bell, breadthAt, facing, gripped, keepTo, lead, strandLight, strandMaterial, strandUniforms, writhing} from './strand.ts'
import TetherDust from './TetherDust.ts'

type Points = {
  element: (at: Node<'int'>) => Node<'vec4'>
}

const point = new Vector3
const blank = () => new Vector4

/**
 * The satellite’s half of a tether that the landing beat has snapped, see {@link SnappedTether}: it hangs from the satellite like a tail, its threads fraying from the loose end, where it crumbles into dust ({@link TetherDust}), until nothing of it is left.
 * A ribbon like the tether’s, laid out through the rope’s points by the vertex shader.
 */
export default class TetherTail extends Group {
  readonly uniforms = {
    ...strandUniforms(),
    /** how long it is and how much of that lies inside what it holds, in meters, and which share usually does */
    length: uniform(1),
    root: uniform(0),
    within: uniform(0),
    /** how far it has dissolved from its loose end, 0 to 1 */
    worn: uniform(0),
  }
  private readonly dust: TetherDust
  private readonly points = Array.from({length: nodes}, blank)
  private readonly ribbon

  constructor(seed: number) {
    super()
    this.name = 'fusion-tether-tail'
    const material = strandMaterial('fusion-tether-tail')
    const {bend, clock, disc, energy, length, ripple, root, to, width, within, worn} = this.uniforms
    const offset = uniform(seed)
    const points = uniformArray(this.points, 'vec4') as unknown as Points
    const span = length.add(lead)
    // meters from the knot toward the loose end, negative in the lead beyond the knot
    const travel = positionGeometry.x.add(0.5).mul(span).sub(lead)
    const share = travel.div(length).clamp(0, 1)
    const spot = share.mul(nodes - 1).toVar()
    const index = spot.floor().min(nodes - 2).toVar()
    const at = spot.sub(index).toVar()
    const near = (step: number) => points.element(int(index.add(step).clamp(0, nodes - 1))).xyz.toVar()
    // A smooth curve through all of its points.
    const [a, b, c, d] = [near(-1), near(0), near(1), near(2)]
    const [second, third] = [a.mul(2).sub(b.mul(5)).add(c.mul(4)).sub(d), b.mul(3).sub(a).sub(c.mul(3)).add(d)]
    const curve = b.add(c.sub(a).mul(at).add(second.mul(at.mul(at))).add(third.mul(at.pow(3))).mul(0.5))
    const course = c.sub(a).add(second.mul(at.mul(2))).add(third.mul(at.mul(at).mul(3)))
    const direction = course.div(course.length().max(1e-5))
    const from = points.element(int(0)).xyz
    const base = curve.add(direction.mul(travel.min(0)))
    const sides = facing(base, direction)
    const laid = base.add(writhing(sides, share, clock, offset, float(0.012))).add(sides.side.mul(positionGeometry.y.mul(breadthAt(travel, width))))
    material.positionNode = alongWith(laid, to, bend, ripple)
    const along = uv().x.mul(span).sub(lead)
    const across = uv().y.sub(0.5).mul(breadthAt(along, width))
    const place = along.div(length).clamp(0, 1)
    /** how far along what shows of it */
    const showing = place.sub(root).div(root.oneMinus()).saturate()
    /** how far it has come apart here, below 0 where it hasn’t begun to */
    const wear = worn.mul(1 + dissolving).sub(showing.oneMinus()).div(dissolving)
    const {body, glow} = strandLight(this.uniforms, {
      along,
      across,
      // The threads fray as nothing draws them tight anymore.
      spread: wear.max(0).mul(1.6).add(smoothstep(0.55, 1, place).mul(0.9)).add(1),
      tone: place.mul(0.5),
    })
    // It comes apart in fibers along itself, which glow up before they go.
    const fiber = mx_noise_float(vec3(along.mul(46), across.mul(150), offset)).mul(0.75).add(mx_noise_float(vec3(along.mul(150), across.mul(320), offset.add(3))).mul(0.45)).mul(0.62).add(0.5).saturate()
    const alive = smoothstep(wear.sub(0.09), wear.add(0.03), fiber)
    const ember = bell(fiber.sub(wear), 0.09).mul(smoothstep(-0.1, 0.1, wear)).mul(1.8).add(1)
    // Its loose end smolders.
    const tip = bell(showing.sub(worn.mul(1 + dissolving).oneMinus().add(dissolving * 0.4).saturate()).mul(length), 0.05).mul(bell(across, 0.02)).mul(smoothstep(1, 0.7, worn))
    const {glow: glowKept, kept} = gripped(this.uniforms, varying(laid), from, smoothstep(within.sub(0.012), within, along))
    const {outside, past} = beside(to, disc)
    material.colorNode = body.mul(smoothstep(length, length.mul(0.985), along)).mul(ember)
      .add(mix(this.uniforms.swirl, vec3(1), 0.4).mul(tip).mul(1.6))
      .mul(alive)
      .add(glow.mul(glowKept).mul(smoothstep(1, 0.6, worn)))
      .mul(energy).mul(kept).mul(unhidden).mul(outside.max(past.oneMinus()))
    this.ribbon = new Mesh(new PlaneGeometry(1, 1, 72, 1), material)
    this.dust = new TetherDust(seed, this.uniforms)
    for (const mesh of [this.ribbon, this.dust]) {
      mesh.renderOrder = drawOrder.marks
      mesh.frustumCulled = false
      this.add(mesh)
    }
  }

  dispose() {
    this.ribbon.geometry.dispose()
    this.ribbon.material.dispose()
    this.dust.dispose()
  }

  /** Keeps it to what it grips around its knot. */
  grip(grip: Grip | undefined) {
    keepTo(this.uniforms, grip)
  }

  /** Lays it out as it is `age` seconds after the snap, as bright as `gain` has it. */
  lay(tether: SnappedTether, age: number, gain: number) {
    const length = tether.lengthAt(age)
    for (const [node, place] of this.points.entries()) {
      tether.at(node, age, point)
      place.set(point.x, point.y, point.z, 0)
    }
    this.uniforms.length.value = length
    this.uniforms.root.value = tether.root
    this.uniforms.within.value = tether.buried(age) * length
    this.uniforms.worn.value = dissolved(age, tether.linger)
    this.uniforms.energy.value = tailGlow(age, tether.linger) * gain
    this.dust.gain.value = gain
    this.dust.settle(tether, age)
  }
}
