import type {DataTexture, Node} from 'three/webgpu'

import {cameraPosition, color, float, hash, mix, normalWorldGeometry, positionWorld, select, texture, time, vec2, vec3} from 'three/tsl'
import {ClampToEdgeWrapping} from 'three/webgpu'

import {insideBy, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy, cellSeed, cellTone} from '../walls/localWallPlane.ts'
import grain from './grain.ts'
import layout, {cornice, roseFrame} from './layout.ts'
import LobbyFinish from './LobbyFinish.ts'
import {width as columns, crown, height, span} from './medusa.ts'

type Point = Node<'vec2'>

/** A shoal rising in the current. Each animal steers and pulses independently, with a second traveling wave down the oral arms. Displace the texture, not the geometry the pictures hang on. */
function shoal(map: DataTexture, p: Point, spacing: number, speed: number, salt: number) {
  const extent = vec2(spacing, spacing * 1.24)
  // Stagger the columns, so animals don’t swim in straight ranks. Offset the other sides of the hall by whole cells.
  const side = normalWorldGeometry.z.add(normalWorldGeometry.x.mul(2))
  const stream = p.sub(time.mul(vec2(speed * 0.235, speed))).div(extent).add(vec2(side.sub(2).mul(19), 0))
  const grid = stream.add(vec2(0, cellTone(stream.x.floor().add(2755), salt).mul(0.84)))
  const id = cellSeed(grid.floor(), salt)
  const random = (n: number) => hash(id.add(n * 7193))
  const phase = random(1).mul(Math.PI * 2)
  const beat = time.mul(random(2).mul(0.61).add(1.33)).add(phase)
  const pulse = beat.sin()
  const center = vec2(random(3).mul(0.32).add(0.34), random(4).mul(0.198).add(0.56).add(beat.cos().mul(0.009)))
  const cell = grid.fract()
  const radius = random(5).mul(0.046).add(0.086).mul(spacing)
  const offset = cell.sub(center).mul(extent).div(radius)
  const turn = phase.sin().mul(0.28).add(beat.mul(0.32).cos().mul(0.11))
  const rotate = (v: Point) => vec2(v.dot(vec2(turn.cos(), turn.sin())), v.dot(vec2(turn.sin(), turn.cos().negate())))
  const {x, y} = rotate(offset)
  const sway = beat.sub(y.mul(1.93)).sin().mul(y.smoothstep(0, 3.8)).mul(0.46)
  const squeeze = pulse.mul(y.smoothstep(0.1, 1.62).oneMinus())
  const u = x.mul(squeeze.mul(0.115).add(1)).add(sway)
  const v = y.mul(squeeze.mul(-0.149).add(1)).mul(random(7).mul(0.29).add(0.91))
  const scale = vec2(1 / span, 0.5 / span)
  // Use gradients of the smooth layer, not a jump to the center of another jelly.
  const uv = vec2(u, v).add(vec2(span / 2, crown)).mul(scale)
  const sample = (at: Point) => texture(map, at).grad(rotate(p.dFdx()).div(radius).mul(scale), rotate(p.dFdy()).div(radius).mul(scale))
  const body = sample(uv)
  const arms = sample(uv.add(vec2(sway.mul(-0.45), 0))).a
  const drift = random(6).smoothstep(0.38, 0.76)
  const rim = mix(vec3(0.105, 0.84, 1.26), vec3(1.47, 0.195, 0.38), drift)
  const tendril = mix(vec3(0.21, 0.35, 1), vec3(1, 0.32, 0.085), drift)
  const haze = vec2(x, y.add(0.24)).dot(vec2(x, y.add(0.24))).mul(-0.72).exp().mul(0.123)
  const glow = rim.mul(body.r.add(haze).add(arms.mul(0.52))).add(tendril.mul(body.b.mul(0.82).add(arms.mul(0.39))))
  const fade = cell.min(cell.oneMinus()).smoothstep(0.01, 0.08)
  const light = glow.add(body.g.mul(vec3(1.29, 1.36, 1.59))).mul(pulse.mul(0.146).add(0.82))
  return light.mul(fade.x.mul(fade.y)).mul(random(8).smoothstep(0, 0.38).mul(0.46).add(0.54))
}
/** Little flecks suspended at different depths in the blue. */
function snow(p: Point, size: number) {
  const cell = p.div(size).add(time.mul(vec2(0.03, -0.083)))
  const id = cellSeed(cell.floor(), 176)
  const jitter = vec2(cellTone(id), cellTone(id, 17)).mul(0.66)
  const r = cell.fract().sub(0.5).sub(jitter).length()
  const radius = hash(id.add(13)).pow2().mul(0.039).add(0.005)
  const width = cell.fwidth().length().max(0.01)
  return bandBy(r, radius, width).mul(visibleDetail(width, 0.48)).mul(time.add(id.mod(187)).sin().mul(0.33).add(0.49))
}

/** A moving ocean behind pressure glass, lit mostly from within. No real hole, second camera or transparency pass. */
export default class PelagicMaterial extends LobbyFinish {
  constructor() {
    super('Pelagic')
    const {p, edge, normal, pixel, wheel, lunette} = layout()
    const {cloud, flow, grit, slope} = grain(p)
    // Refract the view ray at the face of the tank. The finite slope under water also keeps parallax bounded when looking along the wall.
    const ray = positionWorld.sub(cameraPosition).normalize()
    const n = normalWorldGeometry
    const along = vec2(ray.x.mul(n.z).sub(ray.z.mul(n.x)), ray.y)
    const shift = along.div(float(1.333 ** 2).sub(along.dot(along)).sqrt())
    const below = (depth: number) => p.add(shift.mul(depth))
    const map = pixelField('medusa', {
      width: columns,
      height,
      wrapT: ClampToEdgeWrapping,
      blank: [0, 0, 0, 0],
    })
    map.wrapS = ClampToEdgeWrapping
    const far = shoal(map, below(3.2).add(0.93), 1.83, 0.049, 1532)
    const middle = shoal(map, below(1.3).add(vec2(1.36, 0.84)), 2.65, 0.09, 821)
    const near = shoal(map, below(0.39).sub(vec2(2.61, 0)), 4.12, 0.128, 16)
    const colony = near.add(middle.mul(vec3(0.28, 0.4, 0.49))).add(far.mul(vec3(0.054, 0.15, 0.21)))
    // Slanting shafts broken up by waves at the surface. Another pool of light circles the rose.
    const deep = below(4.7)
    const crest = select(lunette, wheel.length().sub(roseFrame).max(0), float(cornice).sub(p.y).max(0))
    const sun = crest.mul(-0.79).exp()
    const stripe = deep.x.add(deep.y.mul(0.39)).add(time.mul(0.14))
    const ripple = deep.x.mul(3.65).sub(time.mul(0.54)).sin().mul(0.31)
    const shaft = stripe.add(ripple).mul(3.24).sin().add(stripe.mul(7.31).sin().mul(0.38)).add(stripe.mul(17.2).sin().mul(0.21))
    const sky = vec3(0.008, 0.414, 0.594).mul(shaft.mul(0.26).add(0.73)).mul(sun)
    const dust = snow(below(0.76), 0.34).add(snow(deep, 0.157).mul(0.31))
    const lit = float(p.y.lessThan(5.25).or(lunette))
    const water = sky.add(vec3(0.006, 0.018, 0.089)).add(dust.mul(vec3(0.35, 0.8, 1))).add(colony).mul(lit)
    const rim = edge.sub(0.07)
    const width = rim.fwidth().max(0.00001)
    const gasket = insideBy(rim, width)
    const seal = bandBy(rim.add(0.026), 0.006, width)
    const glass = mix(color(0x0B_20_35), color(0x29_3D_3F), gasket)
    const transmission = edge.smoothstep(0.047, 0.295).mul(0.69).add(0.31).mul(gasket.oneMinus())
    this.colorNode = glass.mul(flow.mul(0.31).add(1))
    this.emissiveNode = water.mul(transmission).mul(cloud.mul(0.14).add(1)).add(vec3(0.072, 0.45, 0.52).mul(seal))
    this.metalnessNode = gasket.mul(0.55)
    this.roughnessNode = gasket.mul(0.23).add(0.326).add(grit.mul(0.05))
    this.normalNode = normal(slope.mul(0.014), gasket.mul(0.004).mul(visibleDetail(pixel, 0.06)))
  }
}
