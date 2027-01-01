import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, sampler, screenCoordinate, select, texture, vec3, wgsl, wgslFn} from 'three/tsl'

import {oculusTowerRadius} from '#src/lib/gallery/lowerGallery.ts'

import {heightNormal} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {size} from './mineralNoise.ts'
import OculusMaterial, {tie} from './OculusMaterial.ts'

const tools = wgsl(/* wgsl */ `
// The PCG hash of Three’s own hash node.
fn roll(seed: f32) -> f32 {
  let s = u32(seed) * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return f32((w >> 22u) ^ w) * (1. / 4294967296.);
}
fn key(cell: vec2f) -> f32 {
  return (cell.x + 2048.) * 4096. + cell.y + 2048.;
}
fn band(d: f32, radius: f32, width: f32) -> f32 {
  let edges = saturate(.5 - (d + vec2f(-radius, radius)) / width);
  return edges.x - edges.y;
}
fn detail(pixel: f32, span: f32) -> f32 {
  return 1. - smoothstep(.15 * span, .6 * span, pixel);
}
// One air pocket per occupied cell, ever so slightly out of round, which keeps clear of the cells around it.
fn pocket(p: vec2f, nick: f32, pixel: f32) -> f32 {
  // Even the largest has faded away at 6.4 mm per pixel.
  if pixel >= .0064 { return 0.; }
  let cell = p / .038;
  let id = key(floor(cell));
  let at = fract(cell) - .5 - (vec2f(roll(id), roll(id + 9137.)) - .5) * .74;
  let radius = pow(roll(id + 31003.), 4.) * .0033 + .00065;
  let d = length(at * vec2f(1, 1.16)) * .038 + nick * .19;
  return (1. - smoothstep(.36 * radius, 1.2 * radius, d)) * smoothstep(.57, .94, roll(id + 943.)) * detail(pixel, radius * 2.7);
}
// A pass of the floating pan, whose polish survives best at the tips of its blades.
fn sweep(field: texture_2d<f32>, smp: sampler, q: vec2f, wet: f32, bloom: f32) -> f32 {
  let center = key(floor(q));
  let travel = vec2f(roll(center + 35.), roll(center + 7727.)) - .5;
  let delta = fract(q) - .5 + travel * .21;
  let d = length(delta);
  let blades = smoothstep(-.1, .09, dot(delta, travel) + wet * .14);
  let uv = vec2f(d * 1.05 + bloom * .012, q.x * .063 + roll(center));
  let arc = textureSample(field, smp, uv).rb - .5;
  return dot(arc, vec2f(1.39, .4)) * blades * smoothstep(.04, .15, d) * (1. - smoothstep(.31, .395, d));
}`)
/** How light the concrete is, how far it leans toward the warmth of its lime, its roughness and its height, worked out in one walk down the chain of bent noise instead of once for the color, the roughness and the normal each. */
const shuttering = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(/* wgsl */ `
fn shuttering(field: texture_2d<f32>, smp: sampler, p: vec2f, wall: bool, deck: bool, threshold: f32, plan: vec2f) -> vec4f {
  // The run of the walls closes under the tower’s bridge. Its joint is measured in the plan there, so the pixels across it aren’t twelve meters wide.
  let footprint = max(fwidth(p), vec2f(.00001));
  let closure = wall && abs(plan.y + ${oculusTowerRadius}) < .1 && abs(plan.x) < .24;
  let width = vec2f(select(footprint.x, max(fwidth(plan.x), .00001), closure), footprint.y);
  let pixel = max(width.x, width.y);
  // At the Exhibition’s threshold p changes its axes, and its derivative would punch holes into the joint that covers the change.
  let sillWidth = max(fwidth(plan.y), .00001);
  // Uneven curing, from the clouds left by evaporation to the sand in the paste.
  let q = vec2f(dot(p, vec2f(.8, .6)), dot(p, vec2f(-.6, .8)));
  let wet = textureSample(field, smp, q * .016).rg - .5;
  let bloom = textureSample(field, smp, p * .088 + wet * .026).rg - .5;
  let silt = textureSample(field, smp, q * .41 + bloom * .037).rg - .5;
  let grit = textureSample(field, smp, p * 2.94 + silt * .021) - .5;
  let dust = textureSample(field, smp, q * 8.7 + grit.rg * .013).a - .5;
  let mottle = wet.r * .23 + bloom.r * .19 + silt.g * .22 + grit.r * .37 + grit.b * .29 + dust * .26;
  let chalk = wet.g * .52 + bloom.g * .42 + silt.r * .25;
  let sand = grit.g * .64 + grit.a + silt.g * .26;
  let coarse = (smoothstep(.25, .51, sand) - smoothstep(.3, .58, -sand)) * .23;
  let nick = grit.g * .0014 + silt.r * .0015;
  var tone = 1.;
  var rough = .82;
  var rise = 0.;
  if wall {
    // Seven horizontal planks to a lift. Their lengths and staggers vary on their own in each course.
    let y = p.y + nick;
    let board = ${2 * tie / 7};
    let lift = ${2 * tie};
    let row = floor(y / board) + 200.;
    let span = roll(row) * 1.7 + 2.;
    let along = (p.x + roll(row + 401.) * span) / span;
    let plank = row * 1024. + floor(along);
    let across = (fract(y / board) - .5) * board;
    let gap = abs(fract(y / board + .5) - .5) * board;
    let end = abs(fract(along + .5) - .5) * span;
    let joint = abs(fract(y / lift + .5) - .5) * lift;
    let stopEnd = select(band(threshold, .004, sillWidth), band(plan.x, .004, width.x), closure);
    let butt = max(band(end, .0017, width.x), stopEnd);
    let fin = band(gap, .002, width.y);
    let margin = (1. - smoothstep(0., .014, gap)) * detail(width.y, .045);
    let stop = band(joint, .004, width.y);
    let bleed = (1. - smoothstep(0., .042, joint)) * (bloom.g + .45) * detail(width.y, .11);
    // The tone of a plank fades out at its very edge, where its jump would be narrower than a pixel.
    let edge = min(end / width.x, gap / width.y);
    let plankTone = (roll(floor(y / lift) + 51.) - .5) * .22 + (roll(plank) - .5) * .29 * detail(width.y, board) * saturate(2. * edge);
    // Rough-sawn grain printed in reverse, whose fibers flow round the occasional knot and crowd on its shoulders.
    let knot = vec2f((fract(along) - roll(plank + 937.) * .7 - .15) * span * .34, across + (roll(plank + 337.) - .5) * board);
    let shoulder = (1. - smoothstep(.008, .064, length(knot))) * roll(plank + 51.);
    let bend = shoulder * knot.y * -.74 + bloom.g * .012;
    let uv = vec2f(p.x, p.y + bend) * vec2f(.056, 1.15) + roll(plank + 509.) * 11.;
    let grain = textureSample(field, smp, uv) - .5;
    let splinter = textureSample(field, smp, uv * vec2f(2.3, 3.8) + grain.r * .006).r - .5;
    let wood = (grain.g * .32 + splinter * .37 + grain.a * .13 - shoulder * .16) * saturate(2. * edge);
    let chatter = silt.r * .8 + 1.;
    let shutter = plankTone + wood - margin * .13 + fin * .37 * (1. - stop) - butt * .37 - stop * .62 - bleed * .27;
    let ridge = (1. - smoothstep(0., .004, gap)) * .00076 * chatter;
    let cuts = smoothstep(0., .003, end) * .00065 + smoothstep(.002, .007, joint) * .0014;
    let hole = pocket(p, nick, pixel);
    tone += shutter;
    rise = (wood * .00038 + ridge + cuts) * detail(pixel, .022) - hole * .00065;
    // Form ties: a chalky ring, a chamfer that catches the light and a recessed plug of mortar.
    let axis = (fract(p / ${tie}) - .5) * ${tie};
    let r = length(axis) + nick * .4;
    if r < .051 {
      let close = detail(pixel, .052);
      let socket = saturate(.5 - (r - .021) / pixel) * close;
      let plug = saturate(.5 - (r - .014) / pixel) * close;
      let lip = band(r - .022, .0016, pixel) * close;
      let shade = clamp(axis.y / ${tie * 0.034}, -1., 1.);
      let halo = (1. - smoothstep(.021, .05, r)) * chatter * close;
      let cone = (socket - plug) * (shade * .24 + .51) + plug * .38 - lip * .18 - halo * .08;
      tone = (tone - shutter * socket) * (1. - cone);
      // The slope of the chamfer is a centimeter wide. Once it is down to a few pixels, they would catch the sun one by one.
      rise -= (1. - smoothstep(.013, .023, r)) * detail(pixel, .008) * .004;
    }
    tone *= 1. - hole * .44;
  } else if deck {
    // Two crossing passes of a floating pan over the slabs, either of which can erase part of the one underneath, and saw cuts between them.
    let a = sweep(field, smp, p * .51, wet.r, bloom.g);
    let b = sweep(field, smp, q * .46 + .37, wet.r, bloom.g);
    let burnish = mix(a, b, wet.g + .5) + chalk * .74;
    let d = abs(fract(p / 2.4 + .5) - .5) * 2.4 + nick;
    let cut = max(max(band(d.x, .003, width.x), band(d.y, .003, width.y)), band(threshold, .004, sillWidth));
    let wear = (1. - smoothstep(0., .017, min(min(d.x, d.y), threshold))) * detail(pixel, .05);
    let pour = (roll(key(floor(p / 2.4))) - .5) * saturate(2. * min(d.x / width.x, d.y / width.y));
    tone = (1. + burnish * .44 + pour * .24 + wear * .24) * (1. - cut * .74);
    rough = .52 + burnish * .23 + cut * .29;
    rise = bloom.r * .0007 + burnish * .00037 - (1. - smoothstep(.001, .006, min(d.x, d.y))) * .0016 * detail(pixel, .02);
  } else {
    // The soffits keep the broad sheet marks of the ply that held them up.
    let pitch = vec2f(2.4, 1.2);
    let d = abs(fract(p / pitch + .5) - .5) * pitch;
    let seam = max(band(d.x, .0024, width.x), band(d.y, .0024, width.y));
    tone += (roll(key(floor(p / pitch))) - .5) * .24 * saturate(2. * min(d.x / width.x, d.y / width.y)) - seam * .56;
    rise = -seam * .0012;
  }
  rise += silt.g * .00011 + grit.a * .000046;
  return vec4f(vec2f(1. + mottle + coarse, chalk) * max(.12, tone), clamp(rough + grit.g * .16, .34, 1.), rise * detail(pixel, .08));
}`, [tools])

/** Silver-gray in situ concrete. Seven horizontal planks to a lift, ply under the decks, power-floated on top. */
export default class ShutteredConcreteMaterial extends OculusMaterial {
  constructor() {
    super('Silver shuttering')
    const field = texture(pixelField('mineralNoise', {
      width: size,
      height: size,
      blank: [128, 128, 128, 128],
    }))
    const surface = (shuttering(field, sampler(field), this.p, this.wall, this.floor, this.threshold, this.plan) as Node<'vec4'>).toVar()
    const cement = select(this.floor, color(hsl.integer(206, 4, 44)), color(hsl.integer(228, 3, 53)))
    this.colorNode = cement.rgb.mul(vec3(0.36, 0.25, 0.13).mul(surface.y).add(surface.x).max(0.02))
    this.roughnessNode = surface.z
    this.normalNode = heightNormal(surface.w)
    // Every four pixels share their shadows, as on the iron tables, or the glazing would leave a screen of dots in the patches of sun.
    const offset = screenCoordinate.xy.floor().mod(2).negate().add(0.5)
    this.receivedShadowNode = (shadow = float(1)) => shadow.add(shadow.dFdx().mul(offset.x).sub(shadow.dFdy().mul(offset.y)).mul(0.64)).clamp(0, 1)
  }
}
