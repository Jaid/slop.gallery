import type {FillLayer, OrbGlassOptions, OrbRay} from '../base/OrbGlassMaterial.ts'
import type {FirTier} from './tree.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {array, atan, Break, cross, float, Fn, fwidth, If, Loop, mix, modelWorldMatrixInverse, mx_cell_noise_vec3, select, smoothstep, time, vec2, vec3, vec4} from 'three/tsl'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import OrbGlassMaterial from '../base/OrbGlassMaterial.ts'
import {coverage, ellipsoidHit, globeFrame, planeDepth, rgb, turn} from '../lib/fill.ts'
import {orbNoise} from '../lib/noise.ts'
import {branchDroop, branchReach, firTiers, lightString, snowMound, tierHollow, tipSharpness, treeLayout, treeStar, trunk, tuftReach} from './tree.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>
type Vec3 = Node<'vec3'>

/** steps of the march through the needles: it races up to the shell of needles round each tier, and steps through the shell evenly */
const traceSteps = 150
/** how close to the shell of needles or the trunk the march counts as having reached them, in radii of the orb */
const surfaceDistance = 0.0015
/** how much of the distance to the shell the march dares at once: the branch tips and tufts bend the field, so it never takes the whole distance */
const stepShare = 0.6
/**
 * The shell of needles round every tier: how deep it is in from the tier’s outline, after which the needles grow so dense that nothing shows through, how far apart the march samples it, how dense its needles are where they grow, and how finely they are laid out, in strands per radius of the orb.
 * The march stops in it where the needles it went through block about half the view, a little more or less from pixel to pixel and frame to frame, so the temporal antialiasing softens the bristles’ edges without blurring them.
 */
const needleShell = {
  depth: 0.045,
  step: 0.0024,
  density: 170,
  scale: 70,
}
/** the cylinder round the trunk the tree stands within, which the march stays inside: its radius and the heights of its bottom and top */
const treeBound = {
  radius: Math.max(...firTiers.map(tier => tier.radius * (1 + branchReach))) + 0.03,
  bottom: trunk.bottom,
  top: firTiers.at(-1)!.top + 0.02,
}
/** the steps of the march that sorts the snowflakes and the star in front of the tree and the snow */
const layerSteps = 12
/**
 * The cylinders round the globe’s axis the snowflakes drift down on, from the inside out: their radius, how many flakes fit above one another per radius of the orb, how fast they sink, in radii a second, and how large they are, as a share of the space each has.
 * Every flake has a place of its own on its shell, so no flake reaches past it.
 */
const snowShells = [
  {
    radius: 0.6,
    rows: 10,
    fall: 0.045,
    size: 0.11,
  },
  {
    radius: 0.75,
    rows: 12,
    fall: 0.055,
    size: 0.1,
  },
  {
    radius: 0.89,
    rows: 14,
    fall: 0.04,
    size: 0.09,
  },
].map(shell => ({
  ...shell,
  /** how many places for flakes there are round the shell, square ones */
  around: Math.max(6, Math.round(Math.PI * 2 * shell.radius * shell.rows)),
}))
/** the share of the places on a shell that hold a flake */
const flakeShare = 0.3
/** how brightly the fairy lights shine on what lies round them, and how brightly their bulbs glow */
const bulbPower = 0.005
const bulbGlow = 3
/** how brightly the star shines on the tree, and how brightly it glows itself */
const starPower = 0.05
const starGlow = 2.6
const fir = rgb(christmasColors.fir)
const firLight = rgb(christmasColors.firLight)
const gold = rgb(christmasColors.gold)
const goldDeep = rgb(christmasColors.goldDeep)
const warm = rgb(christmasColors.warm)
const snow = rgb(christmasColors.snow)
const night = rgb(christmasColors.night)
const burgundy = rgb(christmasColors.burgundy)
/** the bark of the trunk */
const bark = rgb(hsl.integer(45, 45, 22))
/** the blue that snow takes in its own shade */
const snowShade = rgb(hsl.integer(262, 45, 40))
/** the room the tree stands in, which lights it faintly from all round where the lights don’t reach: warm from below, where the lights glow off the snow, the cool blue of the night above */
const roomBelow = rgb(hsl.integer(55, 60, 40)).mul(0.08)
const roomAbove = rgb(hsl.integer(255, 45, 55)).mul(0.1)
/** a soft light from wherever the viewer stands, as the glass gathers the room’s light toward them, so no side of anything sinks into black */
const viewFill = rgb(hsl.integer(60, 30, 80)).mul(0.16)
/** the cool light of the room outside the glass, which models the tree from above and in front whichever way the ball lies, and how bright it is */
const keyDirection = vec3(-0.35, 0.85, 0.4).normalize()
const keyColor = rgb(hsl.integer(240, 25, 88)).mul(0.36)
/** the radius of the gold wire the baubles hang by, in radii of the orb */
const hookRadius = 0.0022
const starCenter = vec3(...treeStar.center)
const moundCenter = vec3(...snowMound.center)
/** The signed distance from the point `w`, in the half plane round the trunk’s axis, to the segment from `a` to `b`, and on which side of it the point lies: negative to its right. */
function segment(w: Vec2, a: Vec2, b: Vec2) {
  const pa = w.sub(a)
  const ba = b.sub(a)
  const along = pa.dot(ba).div(ba.dot(ba)).clamp()
  return {
    distance: pa.sub(ba.mul(along)).length(),
    side: ba.x.mul(pa.y).sub(ba.y.mul(pa.x)),
  }
}
/** The distance from `p` to the trunk, a log from the snow up under the lowest tier, in radii of the orb, negative inside it. */
function trunkDistance(p: Vec3) {
  return p.xz.length().sub(trunk.radius).max(p.y.sub((trunk.top + trunk.bottom) / 2).abs().sub((trunk.top - trunk.bottom) / 2))
}
/**
 * The distance from `p` to the outline of the fir’s needles, in radii of the orb, negative inside it, without its trunk: every tier is a cone over a hollow underside, swept round the trunk, its branch tips standing out and drooping all round, tufted by noise. Within {@link needleShell} of the outline, the needles are a volume rather than a surface. `firDistance` of `tree.ts` mirrors it without the tufts.
 */
const firDistance = Fn(([p]: [Vec3]) => {
  const out = p.xz.length()
  const angle = atan(p.z, p.x)
  let distance: Float = float(1e3)
  for (const tier of firTiers) {
    const tip = angle.mul(tier.branches).add(tier.phase).cos().mul(0.5).add(0.5).pow(tipSharpness)
    const height = tier.top - tier.base
    // The section through the tier at this turn: its apex on the axis, its hem out at the branch tip, and the top of its hollow back on the axis.
    const apex = vec2(0, tier.top)
    const hem = vec2(tip.mul(branchReach).add(1).mul(tier.radius), tip.mul(-branchDroop).add(tier.base))
    const hollow = vec2(0, tier.base + height * tierHollow)
    const w = vec2(out, p.y)
    const slope = segment(w, apex, hem)
    const under = segment(w, hem, hollow)
    // The section runs clockwise, so it lies to the right of both edges.
    const inside = slope.side.lessThan(0).and(under.side.lessThan(0))
    const edge = slope.distance.min(under.distance)
    distance = distance.min(select(inside, edge.negate(), edge))
  }
  // Tufts of needles, which only roughen the field near the needles, where it counts.
  const near = smoothstep(0.08, 0.02, distance)
  return distance.add(orbNoise(p.mul(14).add(3.1)).x.mul(tuftReach).mul(near))
})
/**
 * How densely needles grow at `p`, `depth` radii in from the outline of the fir: bristles radiating out from the trunk and slanting down, like those of a bottle brush, that crowd closer the deeper in, until nothing shows through.
 * Where a pixel spans several bristles, they blend into their average, so they never break up into noise.
 */
function needleDensity(p: Vec3, depth: Float, pixel: Float) {
  const out = p.xz.length()
  // Laid out round the trunk, a little longer out along the bristles than across them, so tufts of needles stick out from the branches.
  const bristle = vec3(atan(p.z, p.x).mul(out.max(0.05)), p.y.sub(out.mul(0.15)), out.mul(0.6)).mul(needleShell.scale)
  const clusters = orbNoise(bristle.add(2.9))
  const strands = smoothstep(0.05, 0.3, clusters.y.add(clusters.x.mul(0.4)))
  const resolved = smoothstep(0.7, 0.25, pixel.mul(needleShell.scale))
  const deeper = depth.div(needleShell.depth).clamp()
  return mix(float(0.3), strands, resolved).mul(1.5).add(deeper.pow(2).mul(1.1)).mul(needleShell.density).mul(smoothstep(0.002, 0.008, depth))
}
/** Where a ray meets a box of the half size `half` round the origin, from the outside, and with which of its faces: the depth, or −1 where it misses, and the face’s outward normal. */
function boxHit(origin: Vec3, direction: Vec3, half: Vec3) {
  const inverse = direction.sign().add(vec3(direction.equal(vec3(0)))).div(direction.abs().max(1e-6))
  const near = half.negate().sub(origin).mul(inverse)
  const far = half.sub(origin).mul(inverse)
  const entry = near.min(far)
  const exit = near.max(far)
  const enter = entry.x.max(entry.y).max(entry.z)
  const leave = exit.x.min(exit.y).min(exit.z)
  const face = select(entry.x.greaterThanEqual(entry.y.max(entry.z)), vec3(1, 0, 0), select(entry.y.greaterThanEqual(entry.z), vec3(0, 1, 0), vec3(0, 0, 1)))
  return {
    depth: select(enter.lessThan(leave).and(enter.greaterThan(0)), enter, float(-1)),
    normal: face.mul(direction.sign().negate()),
  }
}

/**
 * Christmas Eve in a glass bauble: a little fir tree stands in a drift of snow in the middle of the glass, wound with a string of fairy lights that swell and fade each at its own pace, hung with lacquered and mirrored baubles and crowned with a glowing golden star, presents wrapped under it, while snow drifts down slowly round it toward the floor, out of the dark of a winter night glittering with distant lights.
 * The tree is set in the glass, so it rolls and tumbles with the ball; the falling snow keeps to the world’s up, like in a snow globe.
 */
export default class FirTreeOrbMaterial extends OrbGlassMaterial {
  constructor(options: OrbGlassOptions) {
    super(options, {
      name: 'orb-fir-tree',
      fillIor: 1.24,
      tint: hsl.integer(70, 30, 88),
    })
  }

  protected override fill(ray: OrbRay) {
    const {direction, length, origin} = ray
    const {baubles, fairyLights, presents} = treeLayout()
    const lightPositions = array(fairyLights.map(light => vec4(...light.position, light.phase)))
    const lightColors = array(fairyLights.map(light => vec4(rgb(light.color), light.rate)))
    const baubleShapes = array(baubles.map(bauble => vec4(...bauble.position, bauble.radius)))
    const baubleColors = array(baubles.map(bauble => vec4(rgb(bauble.color), bauble.metallic ? 1 : 0)))
    const baubleHooks = array(baubles.map(bauble => float(bauble.hook)))
    const pixel = fwidth(origin).length().max(1e-5).toVar('christmasPixel')
    const view = direction.negate()
    const depth = length.toVar('christmasDepth')
    /** what the ray met first: 0 nothing, 1 the fir’s needles, 2 a bauble or its hook, 3 a present, 4 the snow, 5 the trunk */
    const kind = float(0).toVar('christmasKind')
    const normal = vec3(0, 1, 0).toVar('christmasNormal')
    const albedo = vec3(0).toVar('christmasAlbedo')
    /** how strongly it mirrors the lights, and how sharply */
    const shine = float(0).toVar('christmasShine')
    const gloss = float(8).toVar('christmasGloss')
    /** how much of the light comes through the needles from behind, which softens their shading */
    const wrap = float(0).toVar('christmasWrap')
    const metallic = float(0).toVar('christmasMetallic')
    const glitter = float(0).toVar('christmasGlitter')
    // The snow, met in closed form, its outline faded over a pixel where the ray grazes it.
    // Where the glass dips into the drift, the ray starts out in the snow.
    const mound = ellipsoidHit(origin, direction, moundCenter, [vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1)], [...snowMound.radii])
    const inMound = origin.sub(moundCenter).div(vec3(...snowMound.radii)).length().lessThan(1)
    const moundDepth = select(inMound, float(0.001), mound.depth)
    If(inMound.or(mound.depth.greaterThan(0).and(mound.depth.lessThan(depth)).and(mound.coverage.greaterThan(0.5))), () => {
      depth.assign(moundDepth)
      kind.assign(4)
      const point = origin.add(direction.mul(moundDepth))
      const drifts = orbNoise(point.mul(vec3(5, 3, 5)).add(1.3))
      const ripples = orbNoise(point.mul(vec3(22, 8, 22)).add(4.4))
      normal.assign(point.sub(moundCenter).div(vec3(...snowMound.radii.map(radius => radius * radius))).normalize().add(vec3(drifts.x, 0, drifts.z).mul(0.35)).add(vec3(ripples.x, 0, ripples.y).mul(0.12)).normalize())
    })
    // The fir, marched within the cylinder it stands in.
    const a = direction.x.mul(direction.x).add(direction.z.mul(direction.z)).max(1e-6)
    const b = origin.x.mul(direction.x).add(origin.z.mul(direction.z))
    const c = origin.x.mul(origin.x).add(origin.z.mul(origin.z)).sub(treeBound.radius ** 2)
    const disc = b.mul(b).sub(a.mul(c))
    const root = disc.max(0).sqrt()
    const slabLow = float(treeBound.bottom).sub(origin.y).div(direction.y)
    const slabHigh = float(treeBound.top).sub(origin.y).div(direction.y)
    const enter = b.negate().sub(root).div(a).max(slabLow.min(slabHigh)).max(0)
    const leave = b.negate().add(root).div(a).min(slabLow.max(slabHigh)).min(depth)
    /** how deep in the shell of needles the march stopped */
    const shellDepth = float(0).toVar('christmasShellDepth')
    If(disc.greaterThan(0).and(enter.lessThan(leave)), () => {
      const travelled = enter.add(ray.jitter.mul(needleShell.step)).toVar('christmasTravelled')
      const seen = float(1).toVar('christmasSeen')
      // A second roll of the per-pixel jitter, independent of where the steps fall.
      const threshold = ray.jitter.mul(7.31).add(0.37).fract().mul(0.12).add(0.44)
      Loop({
        start: 0,
        end: traceSteps,
        type: 'int',
      }, () => {
        const sample = origin.add(direction.mul(travelled)).toVar()
        const toTrunk = trunkDistance(sample)
        If(toTrunk.lessThan(surfaceDistance), () => {
          depth.assign(travelled)
          kind.assign(5)
          Break()
        })
        const outline = firDistance(sample).toVar()
        If(outline.lessThan(0), () => {
          // Within the shell, the needles swallow the view as far as they are dense.
          const inward = outline.negate()
          seen.mulAssign(needleDensity(sample, inward, pixel).mul(-needleShell.step).exp())
          If(seen.lessThan(threshold).or(inward.greaterThan(needleShell.depth)), () => {
            depth.assign(travelled)
            kind.assign(1)
            shellDepth.assign(inward.min(needleShell.depth))
            Break()
          })
          travelled.addAssign(float(needleShell.step).min(toTrunk.max(surfaceDistance)))
        }).Else(() => {
          travelled.addAssign(outline.min(toTrunk).mul(stepShare).max(surfaceDistance))
        })
        If(travelled.greaterThan(leave), () => {
          Break()
        })
      })
    })
    const treePoint = origin.add(direction.mul(depth)).toVar('christmasTreePoint')
    If(kind.equal(1), () => {
      // Its normal from the outline round the point, by four taps on a tetrahedron, tilted every which way by the needles themselves, the more the deeper in.
      const e = 0.006
      const taps = [vec3(1, -1, -1), vec3(-1, -1, 1), vec3(-1, 1, -1), vec3(1, 1, 1)]
      let gradient: Vec3 = vec3(0)
      for (const tap of taps) {
        gradient = gradient.add(tap.mul(firDistance(treePoint.add(tap.mul(e)))))
      }
      const tangle = orbNoise(treePoint.mul(needleShell.scale * 0.5).add(7.7)).xyz
      normal.assign(gradient.normalize().add(tangle.mul(shellDepth.div(needleShell.depth).mul(0.6).add(0.35))).normalize())
    })
    If(kind.equal(5), () => {
      normal.assign(vec3(treePoint.x, 0, treePoint.z).normalize())
    })
    // The baubles, each met in closed form; the first one the ray meets before anything else wins.
    Loop({
      start: 0,
      end: baubles.length,
      type: 'int',
    }, ({i}) => {
      const shape = baubleShapes.element(i)
      const offset = origin.sub(shape.xyz)
      const along = offset.dot(direction)
      const near = along.mul(along).sub(offset.dot(offset).sub(shape.w.mul(shape.w)))
      const hit = along.negate().sub(near.max(0).sqrt())
      If(near.greaterThan(0).and(hit.greaterThan(0)).and(hit.lessThan(depth)), () => {
        depth.assign(hit)
        kind.assign(2)
        const facing = offset.add(direction.mul(hit)).div(shape.w)
        normal.assign(facing)
        const paint = baubleColors.element(i)
        // A crown of gold, fluted round, caps every bauble where its hook holds it.
        const crown = smoothstep(0.8, 0.84, facing.y)
        const fluted = atan(facing.z, facing.x).mul(12).cos().mul(0.15).add(0.85)
        albedo.assign(mix(paint.xyz, goldDeep.mul(fluted), crown))
        metallic.assign(paint.w.max(crown))
      })
      // The wire hook up from its crown to the branch tip, an upright segment met where the ray passes closest to it across.
      const hook = baubleHooks.element(i)
      const flatDirection = direction.xz
      const flatSquared = flatDirection.dot(flatDirection).max(1e-6)
      const closest = shape.xz.sub(origin.xz).dot(flatDirection).div(flatSquared)
      const across = origin.xz.add(flatDirection.mul(closest)).sub(shape.xz).length()
      const height = origin.y.add(direction.y.mul(closest)).sub(shape.y.add(shape.w.mul(0.9)))
      const wire = pixel.mul(0.5).max(hookRadius)
      If(hook.greaterThan(0).and(across.lessThan(wire)).and(height.greaterThan(0)).and(height.lessThan(hook)).and(closest.greaterThan(0)).and(closest.lessThan(depth)), () => {
        depth.assign(closest)
        kind.assign(2)
        normal.assign(vec3(origin.xz.add(flatDirection.mul(closest)).sub(shape.xz), 0).xzy.normalize().add(view.mul(0.4)).normalize())
        albedo.assign(gold)
        metallic.assign(1)
      })
    })
    // The presents, each a box met in its own frame, its ribbon tied round it both ways.
    for (const {center, half, paper, ribbon, turn: angle} of presents) {
      const shinyRibbon = ribbon === christmasColors.gold || ribbon === christmasColors.silver ? 0.8 : 0
      const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
      const toBox = (vector: Vec3) => vec3(vector.x.mul(cosine).add(vector.z.mul(sine)), vector.y, vector.z.mul(cosine).sub(vector.x.mul(sine)))
      const fromBox = (vector: Vec3) => vec3(vector.x.mul(cosine).sub(vector.z.mul(sine)), vector.y, vector.z.mul(cosine).add(vector.x.mul(sine)))
      const local = toBox(origin.sub(vec3(...center)))
      const way = toBox(direction)
      const hit = boxHit(local, way, vec3(...half))
      If(hit.depth.greaterThan(0).and(hit.depth.lessThan(depth)), () => {
        depth.assign(hit.depth)
        kind.assign(3)
        normal.assign(fromBox(hit.normal))
        const on = local.add(way.mul(hit.depth))
        const band = Math.min(half[0], half[2]) * 0.22
        // The ribbon runs over the top and down every side, crossing on top.
        const tied = smoothstep(band + 0.002, band, on.x.abs()).max(smoothstep(band + 0.002, band, on.z.abs()))
        // The paper is printed with little stars, offset from row to row.
        const print = on.xz.add(on.y).mul(60)
        const star = smoothstep(0.24, 0.16, print.fract().sub(0.5).length()).mul(0.25)
        // The paper creases a little darker along the box’s edges, where it folds.
        // On a face, one of the coordinates relative to the half size is 1; toward an edge, the next largest one nears 1 too.
        const relative = on.abs().div(vec3(...half))
        const nextLargest = relative.x.add(relative.y).add(relative.z).sub(relative.x.max(relative.y).max(relative.z)).sub(relative.x.min(relative.y).min(relative.z))
        const fold = smoothstep(0.86, 1, nextLargest).mul(0.3)
        albedo.assign(mix(rgb(paper).mul(star.add(0.85)).mul(fold.oneMinus()), rgb(ribbon), tied))
        shine.assign(mix(float(0.15), float(0.6), tied))
        gloss.assign(mix(float(10), float(40), tied))
        metallic.assign(tied.mul(shinyRibbon))
      })
      // A bow on top: two loops of the ribbon tilted up off the knot where it crosses.
      for (const side of [-1, 1]) {
        const loopAngle = angle + side * 0.6
        const outward = vec3(Math.cos(loopAngle) * side, 0, -Math.sin(loopAngle) * side)
        const tilted = outward.mul(Math.cos(0.6)).add(vec3(0, Math.sin(0.6), 0)).normalize()
        const sideways = cross(vec3(0, 1, 0), outward).normalize()
        const upright = cross(tilted, sideways)
        const bowSize = Math.min(half[0], half[2]) * 0.55
        const loopCenter = vec3(...center).add(vec3(0, half[1], 0)).add(tilted.mul(bowSize * 0.75))
        const axes: [Vec3, Vec3, Vec3] = [tilted, sideways, upright]
        const radii = [bowSize * 0.8, bowSize * 0.28, bowSize * 0.45] as [number, number, number]
        const loop = ellipsoidHit(origin, direction, loopCenter, axes, radii)
        If(loop.coverage.greaterThan(0.5).and(loop.depth.greaterThan(0)).and(loop.depth.lessThan(depth)), () => {
          depth.assign(loop.depth)
          kind.assign(3)
          const onLoop = origin.add(direction.mul(loop.depth)).sub(loopCenter)
          normal.assign(axes[0].mul(onLoop.dot(axes[0]).div(radii[0] ** 2)).add(axes[1].mul(onLoop.dot(axes[1]).div(radii[1] ** 2))).add(axes[2].mul(onLoop.dot(axes[2]).div(radii[2] ** 2))).normalize())
          albedo.assign(rgb(ribbon))
          shine.assign(0.7)
          gloss.assign(40)
          metallic.assign(shinyRibbon)
        })
      }
    }
    const point = origin.add(direction.mul(depth)).toVar('christmasPoint')
    // The fir: deep green within its shell of needles and fresh toward their tips, darker where the branches crowd each other and in the gaps between them, dusted with snow where they face up.
    const occlusion = float(1).toVar('christmasOcclusion')
    If(kind.equal(1), () => {
      const angle = atan(point.z, point.x)
      // The outermost tier at the point’s height is the highest one whose hem lies below it.
      const tierOf = (pick: (tier: FirTier) => number) => firTiers.slice(1).reduce<Float>((chosen, tier) => select(point.y.greaterThan(tier.base - branchDroop * 0.5), float(pick(tier)), chosen), float(pick(firTiers[0])))
      const branches = tierOf(tier => tier.branches)
      const phase = tierOf(tier => tier.phase)
      const sector = angle.mul(branches).add(phase).div(Math.PI * 2).add(0.5).fract().sub(0.5)
      const tips = orbNoise(point.mul(24).add(5.5))
      const outer = float(1).sub(shellDepth.div(needleShell.depth))
      // The gaps between branches, where the light doesn’t reach.
      const gap = smoothstep(0.3, 0.5, sector.abs())
      const fresh = outer.mul(0.75).add(tips.y.mul(0.2)).sub(gap.mul(0.35)).clamp()
      const green = mix(fir.mul(0.5), firLight, fresh)
      // The deeper in among the needles and the branches, the darker.
      occlusion.assign(outer.mul(0.7).add(0.3).mul(firDistance(point.add(normal.mul(0.05))).add(shellDepth).div(0.05).clamp(0.3, 1)))
      // Frost on the outermost needles where they face up, like the flocking of a bottle-brush tree.
      const lumps = orbNoise(point.mul(20).add(9.1))
      // The upper tiers are steeper, so they hold their frost at steeper slopes.
      const dusted = smoothstep(0.5, 0.85, normal.y.add(lumps.x.mul(0.3)).add(point.y.mul(0.35))).mul(smoothstep(0.6, 0.85, outer)).mul(0.6)
      albedo.assign(mix(green, snow, dusted))
      wrap.assign(0.5)
      shine.assign(dusted.mul(0.1).add(outer.mul(0.06)).add(0.02))
      gloss.assign(10)
      glitter.assign(dusted.mul(0.7))
    })
    // The trunk: rough bark, furrowed lengthwise.
    If(kind.equal(5), () => {
      const furrows = orbNoise(vec3(atan(point.z, point.x).mul(3), point.y.mul(12), 4.2)).x.abs().smoothstep(0, 0.3).mul(0.5).add(0.6)
      albedo.assign(bark.mul(furrows))
      occlusion.assign(firDistance(point.add(normal.mul(0.05))).div(0.05).clamp(0.3, 1))
      shine.assign(0.02)
    })
    // The snow: white, bluer in its own shade, darker under the tree and round the foot of every present, glittering with the odd crystal catching the light.
    If(kind.equal(4), () => {
      let shade: Float = firDistance(point.add(vec3(0, 0.07, 0))).div(0.07).clamp(0.25, 1).mul(smoothstep(0, 0.05, trunkDistance(point.add(vec3(0, 0.02, 0)))).mul(0.6).add(0.4))
      for (const {center, half, turn: angle} of presents) {
        const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
        const offset = point.xz.sub(vec2(center[0], center[2]))
        const local = vec2(offset.x.mul(cosine).add(offset.y.mul(sine)), offset.y.mul(cosine).sub(offset.x.mul(sine)))
        const apart = local.abs().sub(vec2(half[0], half[2])).max(0).length()
        shade = shade.mul(smoothstep(0, 0.06, apart).mul(0.65).add(0.35))
      }
      occlusion.assign(shade)
      const crust = orbNoise(point.mul(40).add(6.6))
      albedo.assign(snow.mul(crust.x.mul(0.12).add(0.86)))
      shine.assign(0.05)
      wrap.assign(0.25)
      glitter.assign(1)
    })
    // Every fairy light shines on what the ray met, and glows where the ray passes it, as far as nothing hides it.
    const diffuse = vec3(0).toVar('christmasDiffuse')
    const specular = vec3(0).toVar('christmasSpecular')
    const halos = vec3(0).toVar('christmasHalos')
    const hit = kind.greaterThan(0)
    Loop({
      start: 0,
      end: fairyLights.length,
      type: 'int',
    }, ({i}) => {
      const placed = lightPositions.element(i)
      const hue = lightColors.element(i)
      // Each swells and fades at its own pace, never quite going out.
      const swell = time.mul(hue.w).add(placed.w.mul(Math.PI * 2)).sin().mul(0.5).add(0.5)
      const lit = hue.xyz.mul(swell.mul(swell).mul(0.6).add(0.4))
      const toLight = placed.xyz.sub(point)
      const distanceSq = toLight.dot(toLight)
      const towards = toLight.div(distanceSq.sqrt().max(1e-4))
      const falloff = float(bulbPower).div(distanceSq.add(0.0015))
      const facing = normal.dot(towards)
      diffuse.addAssign(lit.mul(falloff.mul(facing.add(wrap).div(wrap.add(1)).max(0))))
      specular.addAssign(lit.mul(falloff.mul(normal.dot(towards.add(view).normalize()).max(0).pow(gloss))))
      // The bulb itself and the halo round it, where the ray passes it in front of what it met; a bulb smaller than a pixel spreads its light over the pixel.
      const fromEye = placed.xyz.sub(origin)
      const passing = fromEye.dot(direction)
      const missSq = fromEye.dot(fromEye).sub(passing.mul(passing)).max(0)
      const ahead = select(passing.greaterThan(0).and(passing.lessThan(depth.add(lightString.bulb))), float(1), float(0))
      const size = pixel.max(lightString.bulb)
      const bulb = smoothstep(size, size.mul(0.35), missSq.sqrt()).mul(float(lightString.bulb).div(size).pow(2))
      const halo = float(0.00008).div(missSq.add(0.00008)).mul(0.08).add(missSq.sqrt().mul(-170).exp().mul(0.3))
      halos.addAssign(lit.mul(bulb.mul(bulbGlow).add(halo)).mul(ahead))
    })
    // The star shines on the tree from above, warm gold.
    const toStar = starCenter.sub(point)
    const starDistanceSq = toStar.dot(toStar)
    const starward = toStar.div(starDistanceSq.sqrt().max(1e-4))
    const starLight = gold.mul(float(starPower).div(starDistanceSq.add(0.02)))
    diffuse.addAssign(starLight.mul(normal.dot(starward).add(wrap).div(wrap.add(1)).max(0)))
    specular.addAssign(starLight.mul(normal.dot(starward.add(view).normalize()).max(0).pow(gloss)))
    // The room’s cool light from above, which turns with the world rather than with the ball.
    const key = modelWorldMatrixInverse.mul(vec4(keyDirection, 0)).xyz.normalize().toVar('christmasKey')
    diffuse.addAssign(keyColor.mul(normal.dot(key).add(wrap).div(wrap.add(1)).max(0)))
    specular.addAssign(keyColor.mul(normal.dot(key.add(view).normalize()).max(0).pow(gloss)))
    diffuse.addAssign(viewFill.mul(normal.dot(view).max(0)))
    // The baubles mirror the room round them: the dark of the night above, the warm glow of the lights below, a bright window where the room’s light comes from and the star wherever it is.
    const mirrored = direction.sub(normal.mul(direction.dot(normal).mul(2)))
    const window = smoothstep(0.93, 0.975, mirrored.dot(key)).mul(1.6)
    const room = mix(roomBelow.mul(4), roomAbove.mul(1.5), smoothstep(-0.5, 0.6, mirrored.y)).add(keyColor.mul(window.mul(3))).add(gold.mul(mirrored.dot(starward).max(0).pow(60).mul(4)))
    const fresnel = float(1).sub(normal.dot(view).max(0)).pow(5).mul(0.92).add(0.08)
    const ambient = mix(roomBelow, roomAbove, normal.y.mul(0.5).add(0.5))
    // Glitter: the odd crystal in the snow and on the dusted branches flashing as the viewer moves.
    const grains = point.mul(160)
    const grain = mx_cell_noise_vec3(grains.floor())
    const sparkle = smoothstep(0.3, 0.05, grains.fract().sub(grain.mul(0.5).add(0.25)).length()).mul(select(grain.x.greaterThan(0.8), float(1), float(0))).mul(ray.eye.dot(vec3(4.1, 2.3, 3.7)).add(grain.y.mul(40)).add(time.mul(grain.z.mul(2).add(0.5))).sin().max(0).pow(6)).mul(glitter)
    const snowTint = select(kind.equal(4), mix(snowShade, vec3(1), smoothstep(0, 0.5, diffuse.length().mul(3))), vec3(1))
    const lit = albedo.mul(diffuse.add(ambient)).mul(snowTint).mul(occlusion)
    const lacquer = lit.add(specular.mul(shine)).add(room.mul(fresnel).mul(shine.mul(0.6)))
    // Lacquered glass shines with a sharp highlight over its color; mirrored glass takes the color of what it mirrors.
    const highlight = specular.mul(0.15).add(keyColor.mul(normal.dot(key.add(view).normalize()).max(0).pow(300).mul(10)))
    const mirror = albedo.mul(room.mul(1.6).add(specular.mul(3)).add(diffuse.mul(0.35))).add(highlight.mul(albedo).mul(2))
    const baubleShade = mix(lit.mul(1.1).add(highlight).add(room.mul(fresnel)), mirror, metallic)
    const surface = select(kind.equal(2), baubleShade, mix(lacquer, mirror.mul(0.6).add(lacquer.mul(0.4)), metallic.mul(0.6))).add(warm.mul(sparkle.mul(3)))
    // The star on top: a five-pointed star of polished gold facing whoever looks in, its points beveled along their spines, glowing and throwing out rays that turn slowly and twinkle.
    const facingStar = ray.eye.sub(starCenter).normalize()
    const starUp = vec3(0, 1, 0).sub(facingStar.mul(facingStar.y)).normalize()
    const starSide = cross(starUp, facingStar)
    const starDepth = planeDepth(origin, direction, starCenter, facingStar).toVar('christmasStarDepth')
    const onStar = origin.add(direction.mul(starDepth)).sub(starCenter)
    const flat = vec2(onStar.dot(starSide), onStar.dot(starUp)).div(treeStar.radius).toVar('christmasStarPoint')
    // Folded into one half of one point of the star, by its angle round its middle.
    const starAngle = atan(flat.x, flat.y)
    const sector = Math.PI * 2 / 5
    const within = starAngle.add(sector / 2).sub(starAngle.add(sector / 2).div(sector).floor().mul(sector)).sub(sector / 2)
    const folded = vec2(within.abs().sin(), within.cos()).mul(flat.length())
    // the edge from the point’s tip to the notch beside it
    const tipEnd = vec2(0, 1)
    const notchEnd = vec2(Math.sin(sector / 2), Math.cos(sector / 2)).mul(treeStar.notch)
    const edgeAlong = notchEnd.sub(tipEnd)
    const edgeNormal = vec2(edgeAlong.y, edgeAlong.x.negate()).normalize()
    // The edge’s normal points in toward the middle, so the star’s inside is where the point lies on that side of the edge.
    const starInside = folded.sub(tipEnd).dot(edgeNormal).mul(treeStar.radius)
    const starCoverage = coverage(starInside).mul(select(starDepth.greaterThan(0).and(starDepth.lessThan(depth)), float(1), float(0)))
    // One facet of each point faces up toward the light, the other away; a gleam sweeps over them.
    const bevel = select(within.greaterThan(0), float(1.25), float(0.7)).mul(smoothstep(0, 0.6, flat.length()).mul(0.5).add(0.6))
    const gleam = smoothstep(0.08, 0, flat.x.add(flat.y).mul(0.7).sub(time.mul(0.35).fract().mul(3).sub(1.5)).abs()).mul(0.8)
    const starColor = mix(goldDeep, gold, bevel.mul(0.5)).mul(bevel).mul(starGlow).add(warm.mul(gleam.mul(starGlow)))
    const starReach = flat.length()
    const rays = turn(flat, time.mul(0.1))
    const twinkle = time.mul(1.7).sin().mul(0.25).add(0.75)
    const flare = smoothstep(0.04, 0, rays.x.abs().mul(rays.y.abs().add(0.3))).add(smoothstep(0.04, 0, rays.y.abs().mul(rays.x.abs().add(0.3)))).mul(starReach.mul(-1.2).exp()).mul(twinkle)
    const starHalo = gold.mul(starReach.sub(0.5).max(0).mul(-4.5).exp().mul(0.22).add(flare.mul(0.6))).mul(select(starDepth.greaterThan(0).and(starDepth.lessThan(depth)), float(1), float(0)))
    // The falling snow, in the globe’s frame, so it always sinks toward the floor whichever way the ball lies: soft flakes, each on its shell round the globe’s axis, met once where the ray enters the shell and once where it leaves.
    const toGlobe = globeFrame()
    const globeOrigin = toGlobe(origin).toVar('christmasGlobeOrigin')
    const globeDirection = toGlobe(direction).toVar('christmasGlobeDirection')
    const layers: Array<FillLayer> = []
    for (const [index, shell] of snowShells.entries()) {
      const sa = globeDirection.x.mul(globeDirection.x).add(globeDirection.z.mul(globeDirection.z)).max(1e-5)
      const sb = globeOrigin.x.mul(globeDirection.x).add(globeOrigin.z.mul(globeDirection.z))
      const sc = globeOrigin.x.mul(globeOrigin.x).add(globeOrigin.z.mul(globeOrigin.z)).sub(shell.radius ** 2)
      const sdisc = sb.mul(sb).sub(sa.mul(sc))
      const sroot = sdisc.max(0).sqrt()
      const cell = 1 / shell.rows
      const cellAlong = Math.PI * 2 * shell.radius / shell.around
      for (const side of [-1, 1]) {
        const flakeDepth = sb.negate().add(sroot.mul(side)).div(sa).toVar()
        const met = select(sdisc.greaterThan(0).and(flakeDepth.greaterThan(0)).and(flakeDepth.lessThan(depth)), float(1), float(0))
        const on = globeOrigin.add(globeDirection.mul(flakeDepth))
        const u = atan(on.z, on.x).add(time.mul(0.04 * (index % 2 ? 1 : -1))).mul(shell.around / (Math.PI * 2))
        const v = on.y.add(time.mul(shell.fall)).div(cell)
        const grid = vec2(u, v).floor()
        const wrapped = vec2(grid.x.sub(grid.x.div(shell.around).floor().mul(shell.around)), grid.y)
        const seed = mx_cell_noise_vec3(vec3(wrapped, index * 5.17 + 1.3))
        // Each flake rocks to and fro as it sinks, like a feather.
        const sway = vec2(time.mul(seed.x.mul(0.8).add(0.6)).add(seed.z.mul(30)).sin().mul(0.18), 0)
        const centered = seed.xy.mul(0.36).add(0.32).add(sway)
        const offset = vec2(u, v).fract().sub(centered).mul(vec2(cellAlong, cell))
        const share = seed.z.div(flakeShare)
        const reach = float(shell.size * cell).mul(share.pow(3).mul(1.3).add(0.3))
        const incidence = sroot.div(sa.sqrt().mul(shell.radius))
        const present = select(share.lessThan(1), float(1), float(0)).mul(met).mul(smoothstep(0.25, 0.6, incidence)).mul(side < 0 ? 1 : 0.6)
        const footprint = fwidth(on).length().max(1e-5)
        // soft at its rim, like a flake slightly out of focus, but never softer than a pixel
        const flake = smoothstep(reach.add(footprint.mul(0.5)), reach.mul(0.25).min(reach.sub(footprint.mul(0.5)).max(0)), offset.length()).mul(present)
        // Lit warm by the lights, brightest near the tree.
        const glow = float(0.25).div(on.xz.lengthSq().add(0.25))
        layers.push({
          depth: flakeDepth,
          coverage: flake.mul(seed.y.mul(0.45).add(0.45)),
          color: mix(snow.mul(0.8), warm, glow.mul(0.4)).mul(glow.mul(0.5).add(0.45)),
        })
      }
    }
    // the star, sorted in among the flakes; whatever lies behind what the ray met shows nothing
    layers.push({
      depth: starDepth,
      coverage: starCoverage,
      color: starColor,
    })
    // What the ray met, as a layer the march sorts in after anything in front of it.
    layers.push({
      depth: depth.sub(1e-4).max(0),
      coverage: select(hit, float(1), float(0)),
      color: surface,
    })
    const march = this.march({
      ...ray,
      length: depth,
    }, layerSteps, () => ({
      density: float(0),
      color: vec3(0),
      // a warm haze round the star and the lights, faint
      emission: warm.mul(0.004),
    }), layers)
    // Beyond everything, the night of Christmas Eve on the far side of the glass, deep blue above and glowing warm low down, which keeps to the world like the snow.
    const exit = toGlobe(origin.add(direction.mul(length))).toVar('christmasExit')
    const sky = mix(burgundy.mul(0.2), night.mul(0.9), smoothstep(-0.6, 0.5, exit.y))
    return {
      radiance: march.radiance.add(halos).add(starHalo).add(sky.mul(march.transmittance)),
      transmittance: march.transmittance.mul(0.15),
    }
  }
}
