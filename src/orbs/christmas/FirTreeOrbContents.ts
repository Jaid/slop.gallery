import type {FillLayer, OrbRay} from '../base/OrbContents.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, Break, cross, float, Fn, fwidth, If, int, Loop, mix, modelWorldMatrixInverse, select, smoothstep, time, uniformArray, vec2, vec3, vec4} from 'three/tsl'
import {Color, Vector4} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import OrbContents from '../base/OrbContents.ts'
import {coverage, ellipsoidHit, globeFrame, planeDepth, rgb, turn} from '../lib/fill.ts'
import {orbNoise} from '../lib/noise.ts'
import {firBlades, firBranches, firExtent, firLeader, firOutline, firStem, firTwigs, firWhorls, leaderBottom, leaderNear, lightString, snowMound, treeLayout, treeStar, trunk, twigLengths, twigRolls, whorlMargin, whorlRows} from './tree.ts'

type Float = Node<'float'>
type Int = Node<'int'>
type Vec3 = Node<'vec3'>
type Vec4 = Node<'vec4'>
/** a table of vectors the shader looks up by index, in a uniform buffer */
type Table = {element: (index: Int) => Vec4}

/** the most steps of the march to the fir: it races up to its branches and closes in on them, stopping within half a pixel of the first needles it meets */
const firSteps = 112
/** how much of the distance to the nearest needles the march dares at once, since the distance to the twigs is only estimated */
const stepShare = 0.9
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
/** how close the ray must pass a bulb for its bright glow to show, beyond which that glow is under a two-thousandth of its brightness, while the faint one reaching far shows wherever it passes */
const haloReach = 0.045
/** how brightly the star shines on the tree, and how brightly it glows itself */
const starPower = 0.05
const starGlow = 2.6
/** what the ray met first, as the march and the shading tell it apart */
const kinds = {
  nothing: 0,
  needles: 1,
  bauble: 2,
  present: 3,
  snow: 4,
  trunk: 5,
} as const
/** which part of the fir the field’s distance is to, packed into its last component with how far out along the twig the point lies */
const parts = {
  twig: 0,
  stem: 1,
  leader: 2,
  trunk: 3,
} as const
const fir = rgb(christmasColors.fir)
const firLight = rgb(christmasColors.firLight)
const gold = rgb(christmasColors.gold)
const goldDeep = rgb(christmasColors.goldDeep)
const warm = rgb(christmasColors.warm)
const snow = rgb(christmasColors.snow)
const night = rgb(christmasColors.night)
const burgundy = rgb(christmasColors.burgundy)
/** the needles deep inside the fir, where little light reaches, a dark blue green */
const firDeep = rgb(hsl.integer(165, 60, 12))
/** the bluer needles of some of the fir’s branches, like those of a Nordmann fir’s undersides */
const firBlue = rgb(hsl.integer(175, 45, 24))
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
/** a color’s components in the working color space, like {@link rgb}’s */
function components(value: number) {
  const {r, g, b} = new Color(value)
  return [r, g, b] as const
}
/** Three pseudo-random fractions for a cell of a lattice, by Dave Hoskins’ hash without sine, a handful of operations against the few dozen of MaterialX’s cell noise. */
function hash3(cell: Vec3) {
  const scrambled = cell.mul(vec3(0.1031, 0.103, 0.0973)).fract().toVar()
  scrambled.addAssign(scrambled.dot(scrambled.yxz.add(33.33)))
  return scrambled.xxy.add(scrambled.yxx).mul(scrambled.zyx).fract()
}
/** A triangle wave of period 1 between 0 and 1, like `tree.ts`’s. */
const triangle = (value: Float) => value.fract().mul(2).sub(1).abs()
/** How thick a stem is `share` of the way out to its tip, like `tree.ts`’s. */
const stemThickness = (share: Float) => mix(float(firStem.base), float(firStem.tip), share)
type TreeTables = ReturnType<typeof treeTables>
/**
 * Every table the shader looks things up in, laid out the first time the glass is made: the whorls, how far out each reaches, the branches’ axes and forms, the fairy lights and the baubles, one after another in a single uniform buffer, since a shader may only bind a dozen, named so that every glass and portal showing the tree shares one shader. Each section looks up its rows by index from its own start.
 */
function treeTables() {
  const {reaches} = firExtent()
  const branches = firBranches()
  const {baubles, fairyLights} = treeLayout()
  const sections = {
    whorls: firWhorls.map(whorl => [whorl.branches, whorl.phase, whorl.first, whorl.height] as const),
    // the box each whorl’s needles fill: how far out they reach, how far up and down, and the whorl’s height
    reaches: reaches.map((reach, index) => [reach.out, reach.up, reach.down, firWhorls[index].height] as const),
    axes: branches.map(branch => [...branch.direction, branch.length, branch.sag] as const),
    forms: firWhorls.flatMap(whorl => branches.slice(whorl.first, whorl.first + whorl.branches).map(branch => [whorl.rise, whorl.room, branch.stagger, branch.spread] as const)),
    lightPositions: fairyLights.map(light => [...light.position, light.phase] as const),
    lightColors: fairyLights.map(light => [...components(light.color), light.rate] as const),
    baubleShapes: baubles.map(bauble => [...bauble.position, bauble.radius] as const),
    // the lacquer and the hook’s length, plus 10 for a mirrored one
    baubleColors: baubles.map(bauble => [...components(bauble.color), bauble.hook + (bauble.metallic ? 10 : 0)] as const),
  }
  const buffer = uniformArray(Object.values(sections).flat().map(row => new Vector4(...row)), 'vec4').setName('christmasTree') as unknown as Table
  let start = 0
  return Object.fromEntries(Object.entries(sections).map(([key, rows]) => {
    const offset = start
    start += rows.length
    return [key, {element: (index: Int) => buffer.element(index.add(int(offset)))} satisfies Table]
  })) as Record<keyof typeof sections, Table>
}
/**
 * The fir’s distance field on the GPU, which `culledFirDistance` of `tree.ts` mirrors line by line: `field(point)` gives the distance to the nearest needles, a distance the march may step without reaching needles it didn’t look at, how far out along its branch the nearest needles grow and which part of the fir they belong to, packed with how far out along its twig.
 * It only looks at the two whorls whose branches can reach the point’s height, at the one branch of each nearest the point’s turn round the trunk and at the leader only near it; the whorls left out are no nearer than the boxes or the slabs of height their needles fill and the cone round all of them.
 */
function firField({axes, forms, reaches, whorls}: TreeTables) {
  const {count, lowest, spacing, stray} = whorlRows
  const {cone, down, up} = firExtent()
  const {angle, bend, flatness, lift, start, thickness, tip} = firTwigs
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  const parting = Math.tan((firBlades.upper.elevation + firBlades.lower.elevation) / 2)
  // The distance to the needles of the branch of the whorl `index` nearest the turn `angle` round the trunk, how far out along it they grow and which part, packed with how far out along its twig.
  const branch = Fn(([point, turnAround, index]: [Vec3, Float, Int]) => {
    const whorl = whorls.element(index)
    const sector = float(Math.PI * 2).div(whorl.x)
    const place = turnAround.sub(whorl.y).div(sector).round()
    const which = int(whorl.z.add(place.sub(place.div(whorl.x).floor().mul(whorl.x))))
    const axis = axes.element(which)
    const form = forms.element(which)
    const length = axis.z
    const a = point.x.mul(axis.x).add(point.z.mul(axis.y))
    const b = axis.x.mul(point.z).sub(axis.y.mul(point.x))
    // the stem
    const along = a.clamp(float(0), length)
    const above = point.y.sub(whorl.w.add(form.x.mul(along)).sub(axis.w.mul(along).mul(along))).toVar()
    const stem = vec3(a.sub(along), b, above).length().sub(stemThickness(along.div(length)))
    // the blade of twigs nearest the point, and where in its plane the point lies
    const side = b.abs()
    const upper = above.greaterThan(side.mul(parting))
    const bladeCosine = select(upper, float(Math.cos(firBlades.upper.elevation)), float(Math.cos(firBlades.lower.elevation)))
    const bladeSine = select(upper, float(Math.sin(firBlades.upper.elevation)), float(Math.sin(firBlades.lower.elevation)))
    const bladeReach = select(upper, float(firBlades.upper.reach), float(firBlades.lower.reach))
    const outward = side.mul(bladeCosine).add(above.mul(bladeSine))
    const athwart = above.mul(bladeCosine).sub(side.mul(bladeSine))
    // the nearest twig of that blade, a little longer or shorter than its neighbors, as `twigVariety` of `tree.ts` rolls it
    const bladeIndex = select(b.greaterThan(0), float(1), float(0)).add(select(upper, float(2), float(0)))
    const offset = form.z.add(bladeIndex.mul(firTwigs.spacing / 4))
    const station = a.sub(outward.mul(cosine / sine)).sub(offset).div(firTwigs.spacing).round().max(length.mul(start).sub(offset).div(firTwigs.spacing).ceil()).min(length.sub(offset).div(firTwigs.spacing).floor())
    const base = station.mul(firTwigs.spacing).add(offset)
    const share = base.div(length).clamp()
    const first = triangle(float(which).mul(twigRolls.branch).add(bladeIndex.mul(twigRolls.blade)).add(station.mul(twigRolls.station)))
    const variety = triangle(first.mul(13.37).add(float(which).mul(128).add(bladeIndex.mul(32)).add(station).mul(0.0123)))
    const reach = form.w.mul(bladeReach).mul(2.6).mul(share.oneMinus()).mul(share.sqrt()).min(base.mul(form.y).sub(thickness).div(bladeCosine)).max(0).mul(variety.mul(twigLengths[1]).add(twigLengths[0])).div(sine).max(1e-4)
    const forward = a.sub(base)
    const out = forward.mul(cosine).add(outward.mul(sine))
    const on = out.clamp(float(0), reach)
    const across = forward.mul(sine).sub(outward.mul(cosine))
    const curl = float(lift).sub(on.mul(bend)).mul(on).mul(bladeCosine)
    const onShare = on.div(reach)
    // the distance to the flattened round of needles round the twig, estimated like `needlesDistance` of `tree.ts`
    const radius = mix(float(thickness), float(tip), onShare)
    const offsetBy = vec3(across, out.sub(on), athwart.sub(curl)).div(vec3(radius, radius, radius.mul(flatness)))
    const k0 = offsetBy.length()
    const k1 = offsetBy.div(vec3(radius, radius, radius.mul(flatness))).length().max(1e-6)
    const twig = k0.mul(k0.sub(1)).div(k1)
    return select(twig.lessThan(stem), vec4(twig, along.div(length), 0, onShare.mul(0.99).add(parts.twig)), vec4(stem, along.div(length), 0, parts.stem))
  }).setLayout({
    name: 'christmasBranch',
    type: 'vec4',
    inputs: [{
      type: 'vec3',
      name: 'point',
    }, {
      type: 'float',
      name: 'turnAround',
    }, {
      type: 'int',
      name: 'index',
    }],
  })
  // The distance to the leader, the slender shoot standing up out of the highest whorl, with the two places of its twigs nearest the point.
  const leader = Fn(([point, out, turnAround]: [Vec3, Float, Float]) => {
    const height = point.y.clamp(leaderBottom, firOutline.top)
    const share = height.sub(leaderBottom).div(firOutline.top - leaderBottom)
    const distance = vec2(out, point.y.sub(height)).length().sub(stemThickness(share.mul(0.5).add(0.5))).toVar()
    const [leaderCosine, leaderSine] = [Math.cos(firLeader.angle), Math.sin(firLeader.angle)]
    const last = Math.floor((firOutline.top - leaderBottom) / firLeader.spacing) - 1
    const nearest = point.y.sub(out.mul(leaderCosine / leaderSine)).sub(leaderBottom).div(firLeader.spacing).round()
    const sector = Math.PI * 2 / firLeader.around
    for (const next of [0, 1]) {
      const station = nearest.add(next).clamp(0, last)
      const base = station.mul(firLeader.spacing).add(leaderBottom)
      const offset = turnAround.sub(station.mul(Math.PI * (3 - Math.sqrt(5))))
      const delta = offset.sub(offset.div(sector).round().mul(sector))
      const radial = out.mul(delta.cos())
      const lateral = out.mul(delta.sin())
      const reach = float(firOutline.top).sub(base).div(firOutline.top - leaderBottom).clamp().mul(firLeader.reach / leaderSine).max(1e-4)
      const rise = point.y.sub(base)
      const along = radial.mul(leaderSine).add(rise.mul(leaderCosine))
      const on = along.clamp(float(0), reach)
      const across = radial.mul(leaderCosine).sub(rise.mul(leaderSine))
      distance.assign(distance.min(vec3(across, along.sub(on), lateral).length().sub(on.div(reach).mul(-0.5).add(1).mul(firLeader.thickness))))
    }
    return vec4(distance, share, 0, parts.leader)
  }).setLayout({
    name: 'christmasLeader',
    type: 'vec4',
    inputs: [{
      type: 'vec3',
      name: 'point',
    }, {
      type: 'float',
      name: 'out',
    }, {
      type: 'float',
      name: 'turnAround',
    }],
  })
  const slopeLength = Math.hypot(1, cone.slope)
  const field = Fn(([point]: [Vec3]) => {
    const out = point.xz.length()
    const turnAround = atan(point.z, point.x)
    // The lowest whorl whose branches may reach up to near the point’s height, and the next, where any whorl’s branches might reach down to near it, as far as any whorl’s needles reach…
    const level = point.y.sub(lowest + up + stray + whorlMargin).div(spacing).ceil().clamp(0, count - 1)
    const nearest = branch(point, turnAround, int(level)).toVar()
    const both = level.add(1).lessThan(count).and(point.y.greaterThan(level.add(1).mul(spacing).add(lowest - down - stray - whorlMargin)))
    If(both, () => {
      const next = branch(point, turnAround, int(level.add(1)))
      If(next.x.lessThan(nearest.x), () => {
        nearest.assign(next)
      })
    })
    // …the next one down and the next one up left out no nearer than the box their needles fill, round the trunk’s axis and between the heights they reach…
    const boxOf = (index: Float) => {
      const box = reaches.element(int(index.clamp(0, count - 1)))
      return vec2(out.sub(box.x), box.w.sub(box.z).sub(point.y).max(point.y.sub(box.w).sub(box.y))).max(0).length()
    }
    const higher = level.add(select(both, float(2), float(1)))
    const boxes = select(level.greaterThanEqual(1), boxOf(level.sub(1)), float(1e3)).min(select(higher.lessThan(count), boxOf(higher), float(1e3)))
    // …and those beyond them no nearer than the slabs of height any whorl’s needles reach and the cone round all of them.
    const heightOf = (index: Float) => whorls.element(int(index.clamp(0, count - 1))).w
    const furtherBelow = select(level.greaterThanEqual(2), point.y.sub(heightOf(level.sub(2))).sub(up), float(1e3))
    const furtherAbove = select(higher.add(1).lessThan(count), heightOf(higher.add(1)).sub(down).sub(point.y), float(1e3))
    const envelope = out.sub(float(cone.apex).sub(point.y).mul(cone.slope)).div(slopeLength)
    // The leader only where the point comes near the cylinder its twigs fill, which bounds it from further away.
    const leaderGap = out.sub(firLeader.reach + firLeader.thickness).max(float(leaderBottom - firLeader.thickness).sub(point.y))
    const nearLeader = leaderGap.lessThan(leaderNear)
    const bound = boxes.min(furtherBelow.min(furtherAbove).max(envelope)).min(select(nearLeader, float(1e3), leaderGap))
    If(nearLeader, () => {
      const shoot = leader(point, out, turnAround)
      If(shoot.x.lessThan(nearest.x), () => {
        nearest.assign(shoot)
      })
    })
    // the trunk, tapering from the lowest whorl up, like `trunkRadius` of `tree.ts`
    const girth = mix(float(trunk.radius), float(trunk.tip), point.y.sub(firWhorls[0].height).div(trunk.top - firWhorls[0].height).clamp())
    const trunkDistance = out.sub(girth).max(point.y.sub((trunk.top + trunk.bottom) / 2).abs().sub((trunk.top - trunk.bottom) / 2))
    If(trunkDistance.lessThan(nearest.x), () => {
      nearest.assign(vec4(trunkDistance, 0, 0, parts.trunk))
    })
    return vec4(nearest.x, bound, nearest.y, nearest.w)
  }).setLayout({
    name: 'christmasFir',
    type: 'vec4',
    inputs: [{
      type: 'vec3',
      name: 'point',
    }],
  })
  return {
    field,
    cone,
  }
}
/**
 * Where the ray runs within the lower nappe of a cone round the trunk’s axis, below its apex, from and to, which are equal or reversed where it misses: a ray flatter than the cone runs inside it between where it crosses it, a steeper one beyond them, on the side below the apex, and one that never crosses it lies inside all along or never.
 */
function coneSpan(origin: Vec3, direction: Vec3, {apex, slope}: {
  apex: number
  slope: number
}) {
  const rising = direction.y.greaterThanEqual(0)
  const upward = select(rising, direction.y.max(1e-6), direction.y.min(-1e-6))
  const below = float(apex).sub(origin.y)
  const a = direction.x.mul(direction.x).add(direction.z.mul(direction.z)).sub(direction.y.mul(direction.y).mul(slope ** 2))
  const b = origin.x.mul(direction.x).add(origin.z.mul(direction.z)).add(below.mul(direction.y).mul(slope ** 2))
  const c = origin.x.mul(origin.x).add(origin.z.mul(origin.z)).sub(below.mul(below).mul(slope ** 2))
  const disc = b.mul(b).sub(a.mul(c))
  const root = disc.max(0).sqrt()
  const guarded = select(a.greaterThanEqual(0), a.max(1e-9), a.min(-1e-9))
  const first = b.negate().sub(root).div(guarded)
  const second = b.negate().add(root).div(guarded)
  const earlier = first.min(second)
  const later = first.max(second)
  const flatter = a.greaterThan(0)
  const apexAt = below.div(upward)
  const inside = c.lessThanEqual(0).and(below.greaterThanEqual(0))
  return {
    from: select(disc.lessThan(0), select(inside, float(-1e9), float(1e9)), select(flatter, earlier, select(rising, float(-1e9), later)).max(select(rising, float(-1e9), apexAt))),
    to: select(disc.lessThan(0), select(inside, float(1e9), float(-1e9)), select(flatter, later, select(rising, earlier, float(1e9))).min(select(rising, apexAt, float(1e9)))),
  }
}

/**
 * Christmas Eve in a glass bauble: a little fir tree stands in a drift of snow in the middle of the glass, wound with a string of fairy lights that swell and fade each at its own pace, hung with lacquered and mirrored baubles and crowned with a glowing golden star, presents wrapped under it, while snow drifts down slowly round it toward the floor, out of the dark of a winter night glittering with distant lights.
 * The tree is set in the glass, so it rolls and tumbles with the ball; the falling snow keeps to the world’s up, like in a snow globe.
 */
export default class FirTreeOrbContents extends OrbContents {
  override readonly ior = 1.24
  readonly name = 'fir-tree'
  override readonly tint = hsl.integer(70, 30, 88)

  fill(ray: OrbRay) {
    const {direction, eye, length, origin} = ray
    const {baubles, fairyLights, presents} = treeLayout()
    const tables = treeTables()
    const {baubleColors, baubleShapes, lightColors, lightPositions} = tables
    const {cone, field} = firField(tables)
    const lowestReach = firExtent().reaches[0].out
    // the cone round the fir that holds its baubles too, with the same apex
    const holderCone = {
      apex: cone.apex,
      slope: Math.max(cone.slope, ...baubles.map(({position: [x, y, z], radius}) => (Math.hypot(x, z) + radius) / (cone.apex - y + radius))),
    }
    const pixel = fwidth(origin).length().max(1e-5).toVar('christmasPixel')
    // how wide a pixel opens up per radius the ray runs on through the glass, and how far it has run from the eye as it enters
    const spread = fwidth(direction).length().toVar('christmasSpread')
    const fromEye = origin.sub(eye).length().toVar('christmasFromEye')
    const view = direction.negate()
    const depth = length.toVar('christmasDepth')
    /** what the ray met first, one of {@link kinds} */
    const kind = float(kinds.nothing).toVar('christmasKind')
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
      kind.assign(kinds.snow)
      const point = origin.add(direction.mul(moundDepth))
      const drifts = orbNoise(point.mul(vec3(5, 3, 5)).add(1.3))
      const ripples = orbNoise(point.mul(vec3(22, 8, 22)).add(4.4))
      normal.assign(point.sub(moundCenter).div(vec3(...snowMound.radii.map(radius => radius * radius))).normalize().add(vec3(drifts.x, 0, drifts.z).mul(0.35)).add(vec3(ripples.x, 0, ripples.y).mul(0.12)).normalize())
    })
    // The fir, marched where the ray runs within the cone round it and its baubles, above the foot of its trunk: deterministic, so every frame meets the needles at the same place and the antialiasing keeps them sharp.
    const holder = coneSpan(origin, direction, holderCone)
    const upward = select(direction.y.greaterThanEqual(0), direction.y.max(1e-6), direction.y.min(-1e-6))
    const footAt = float(trunk.bottom).sub(origin.y).div(upward)
    const enter = holder.from.max(select(direction.y.greaterThanEqual(0), footAt, float(-1e9))).max(0).toVar('christmasEnter')
    const leave = holder.to.min(select(direction.y.greaterThanEqual(0), float(1e9), footAt)).min(depth).toVar('christmasLeave')
    /** whether the ray passes through the cone round the tree before it meets anything else, which only then can meet its needles or baubles */
    const nearTree = enter.lessThan(leave).toVar('christmasNearTree')
    const travelled = enter.toVar('christmasTravelled')
    /** what the field tells about the needles the ray met: the distance, how far out along their branch they grow, which part they belong to and how far out along their twig */
    const met = vec4(0).toVar('christmasMet')
    If(nearTree, () => {
      Loop({
        start: 0,
        end: firSteps,
        type: 'int',
      }, () => {
        const sample = field(origin.add(direction.mul(travelled))).toVar()
        // half a pixel where the ray has got to, which is as close as it needs to come
        const near = spread.mul(fromEye.add(travelled)).mul(0.5).max(2e-4)
        If(sample.x.lessThan(near), () => {
          depth.assign(travelled)
          kind.assign(select(sample.w.greaterThanEqual(parts.trunk), float(kinds.trunk), float(kinds.needles)))
          met.assign(sample)
          Break()
        })
        travelled.addAssign(sample.x.min(sample.y).mul(stepShare).max(near.mul(0.5)))
        If(travelled.greaterThan(leave), () => {
          Break()
        })
      })
    })
    const treePoint = origin.add(direction.mul(depth)).toVar('christmasTreePoint')
    If(kind.equal(kinds.needles).or(kind.equal(kinds.trunk)), () => {
      // Its normal from the field round the point, by four taps on a tetrahedron half a pixel across.
      const e = spread.mul(fromEye.add(depth)).mul(0.5).max(6e-4)
      const taps = [vec3(1, -1, -1), vec3(-1, -1, 1), vec3(-1, 1, -1), vec3(1, 1, 1)]
      let gradient: Vec3 = vec3(0)
      for (const tap of taps) {
        gradient = gradient.add(tap.mul(field(treePoint.add(tap.mul(e))).x))
      }
      normal.assign(gradient.normalize())
    })
    // The baubles, each met in closed form; the first one the ray meets before anything else wins.
    If(nearTree, () => Loop({
      start: 0,
      end: baubles.length,
      type: 'int',
    }, ({i}) => {
      const shape = baubleShapes.element(i)
      const paint = baubleColors.element(i)
      const offset = origin.sub(shape.xyz)
      const along = offset.dot(direction)
      const near = along.mul(along).sub(offset.dot(offset).sub(shape.w.mul(shape.w)))
      const hit = along.negate().sub(near.max(0).sqrt())
      const mirrored = select(paint.w.greaterThanEqual(10), float(1), float(0))
      If(near.greaterThan(0).and(hit.greaterThan(0)).and(hit.lessThan(depth)), () => {
        depth.assign(hit)
        kind.assign(kinds.bauble)
        const facing = offset.add(direction.mul(hit)).div(shape.w)
        normal.assign(facing)
        // A crown of gold, fluted round, caps every bauble where its hook holds it.
        const crown = smoothstep(0.8, 0.84, facing.y)
        const fluted = atan(facing.z, facing.x).mul(12).cos().mul(0.15).add(0.85)
        albedo.assign(mix(paint.xyz, goldDeep.mul(fluted), crown))
        metallic.assign(mirrored.max(crown))
      })
      // The wire hook up from its crown to the branch above, an upright segment met where the ray passes closest to it across.
      const hook = paint.w.sub(mirrored.mul(10))
      const flatDirection = direction.xz
      const flatSquared = flatDirection.dot(flatDirection).max(1e-6)
      const closest = shape.xz.sub(origin.xz).dot(flatDirection).div(flatSquared)
      const across = origin.xz.add(flatDirection.mul(closest)).sub(shape.xz).length()
      const height = origin.y.add(direction.y.mul(closest)).sub(shape.y.add(shape.w.mul(0.9)))
      const wire = pixel.mul(0.5).max(hookRadius)
      If(hook.greaterThan(0).and(across.lessThan(wire)).and(height.greaterThan(0)).and(height.lessThan(hook)).and(closest.greaterThan(0)).and(closest.lessThan(depth)), () => {
        depth.assign(closest)
        kind.assign(kinds.bauble)
        normal.assign(vec3(origin.xz.add(flatDirection.mul(closest)).sub(shape.xz), 0).xzy.normalize().add(view.mul(0.4)).normalize())
        albedo.assign(gold)
        metallic.assign(1)
      })
    }))
    // The presents, each a box met in its own frame, its ribbon tied round it both ways, for a ray that gets down as low as their bows before it meets anything else.
    const presentsTop = Math.max(...presents.map(({center, half}) => center[1] + half[1] + Math.min(half[0], half[2]) * 0.55 * 1.3))
    If(origin.y.min(origin.y.add(direction.y.mul(depth))).lessThan(presentsTop), () => {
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
          kind.assign(kinds.present)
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
            kind.assign(kinds.present)
            const onLoop = origin.add(direction.mul(loop.depth)).sub(loopCenter)
            normal.assign(axes[0].mul(onLoop.dot(axes[0]).div(radii[0] ** 2)).add(axes[1].mul(onLoop.dot(axes[1]).div(radii[1] ** 2))).add(axes[2].mul(onLoop.dot(axes[2]).div(radii[2] ** 2))).normalize())
            albedo.assign(rgb(ribbon))
            shine.assign(0.7)
            gloss.assign(40)
            metallic.assign(shinyRibbon)
          })
        }
      }
    })
    const point = origin.add(direction.mul(depth)).toVar('christmasPoint')
    const occlusion = float(1).toVar('christmasOcclusion')
    /** how deep inside the fir the point lies, 0 at the cone round its branch tips to 1 on the trunk’s axis */
    const deepIn = float(1).sub(point.xz.length().div(float(cone.apex).sub(point.y).mul(cone.slope).max(0.02))).clamp().toVar('christmasDeepIn')
    // The fir: deep green within, fresh toward the tips of its twigs and branches, darker the deeper in, a little frost on its outermost twigs where they face up.
    If(kind.equal(kinds.needles), () => {
      const along = met.z
      const twig = met.w.fract().div(0.99)
      const isTwig = select(met.w.lessThan(parts.stem), float(1), float(0))
      // The leader’s twigs stand out in the open between the upper whorls, however near the trunk’s axis they grow.
      const inside = select(met.w.equal(parts.leader), deepIn.mul(0.5), deepIn)
      // from twig to twig and from branch to branch, the needles are a little bluer or yellower, lighter or darker
      const grain = orbNoise(point.mul(38).add(5.5))
      const patch = orbNoise(point.mul(5).add(2.2))
      // New growth at the tips of the twigs and of the branches, lighter and fresher.
      const fresh = smoothstep(0.4, 1, twig).mul(isTwig).mul(0.55).add(smoothstep(0.7, 1, along).mul(0.3)).add(grain.x.mul(0.15)).clamp()
      const needles = mix(mix(fir, firLight, 0.5), firBlue, patch.y.mul(0.4).add(0.2).clamp()).mul(patch.x.mul(0.25).add(grain.y.mul(0.12)).add(1))
      const green = mix(mix(firDeep, needles, smoothstep(0.05, 0.6, inside.oneMinus())), firLight, fresh.mul(inside.oneMinus()).mul(0.8))
      // Deep in among the branches, little light gets in; the field a little way out along the normal tells how crowded the needles are round the point.
      const crowding = field(point.add(normal.mul(0.03))).x.div(0.03).clamp(0.2, 1)
      occlusion.assign(crowding.mul(mix(float(1), float(0.3), inside.pow(1.6))))
      // A dusting of frost on the tips of the outermost twigs where they face up.
      const lumps = orbNoise(point.mul(24).add(9.1))
      const dusted = smoothstep(0.55, 0.95, normal.y.add(lumps.x.mul(0.3))).mul(smoothstep(0.55, 0.95, twig.mul(isTwig))).mul(smoothstep(0.35, 0.1, inside)).mul(0.5)
      albedo.assign(mix(green, snow, dusted))
      wrap.assign(0.5)
      shine.assign(dusted.mul(0.12).add(fresh.mul(0.08)).add(0.04))
      gloss.assign(16)
      glitter.assign(dusted.mul(0.8))
    })
    // The trunk: rough bark, furrowed lengthwise, in the shade of the branches.
    If(kind.equal(kinds.trunk), () => {
      const furrows = orbNoise(vec3(atan(point.z, point.x).mul(3), point.y.mul(12), 4.2)).x.abs().smoothstep(0, 0.3).mul(0.5).add(0.6)
      albedo.assign(bark.mul(furrows))
      occlusion.assign(field(point.add(normal.mul(0.05))).x.div(0.05).clamp(0.3, 1).mul(smoothstep(-0.25, -0.5, point.y).mul(0.6).add(0.4)))
      shine.assign(0.02)
    })
    // The snow: white, bluer in its own shade, darker under the tree and round the foot of every present, glittering with the odd crystal catching the light.
    If(kind.equal(kinds.snow), () => {
      // in the shade of the lowest branches, softly, deepest round the trunk
      let shade: Float = smoothstep(0.2, 1.05, point.xz.length().div(lowestReach)).mul(0.62).add(0.38).mul(smoothstep(0, 0.05, point.xz.length().sub(trunk.radius)).mul(0.6).add(0.4))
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
    const hit = kind.greaterThan(kinds.nothing)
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
      If(hit, () => {
        const toLight = placed.xyz.sub(point)
        const distanceSq = toLight.dot(toLight)
        const towards = toLight.div(distanceSq.sqrt().max(1e-4))
        const falloff = float(bulbPower).div(distanceSq.add(0.0015))
        const facing = normal.dot(towards)
        diffuse.addAssign(lit.mul(falloff.mul(facing.add(wrap).div(wrap.add(1)).max(0))))
        specular.addAssign(lit.mul(falloff.mul(normal.dot(towards.add(view).normalize()).max(0).pow(gloss))))
      })
      // The bulb itself and the halo round it, where the ray passes it in front of what it met: a faint glow reaching far, and only where the ray passes close by, the bulb, which spreads its light over the pixel where it is smaller than one, and the bright glow round it.
      const toBulb = placed.xyz.sub(origin)
      const passing = toBulb.dot(direction)
      const missSq = toBulb.dot(toBulb).sub(passing.mul(passing)).max(0)
      const ahead = passing.greaterThan(0).and(passing.lessThan(depth.add(lightString.bulb)))
      halos.addAssign(lit.mul(select(ahead, float(0.08 * 0.00008).div(missSq.add(0.00008)), float(0))))
      If(ahead.and(missSq.lessThan(haloReach ** 2)), () => {
        const miss = missSq.sqrt()
        const size = pixel.max(lightString.bulb)
        const bulb = smoothstep(size, size.mul(0.35), miss).mul(float(lightString.bulb).div(size).pow(2))
        halos.addAssign(lit.mul(bulb.mul(bulbGlow).add(miss.mul(-170).exp().mul(0.3))))
      })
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
    // Glitter: the odd crystal in the snow and on the frosted twigs flashing as the viewer moves.
    const grains = point.mul(160)
    const grain = hash3(grains.floor())
    const sparkle = smoothstep(0.3, 0.05, grains.fract().sub(grain.mul(0.5).add(0.25)).length()).mul(select(grain.x.greaterThan(0.8), float(1), float(0))).mul(eye.dot(vec3(4.1, 2.3, 3.7)).add(grain.y.mul(40)).add(time.mul(grain.z.mul(2).add(0.5))).sin().max(0).pow(6)).mul(glitter)
    const snowTint = select(kind.equal(kinds.snow), mix(snowShade, vec3(1), smoothstep(0, 0.5, diffuse.length().mul(3))), vec3(1))
    const lit = albedo.mul(diffuse.add(ambient)).mul(snowTint).mul(occlusion)
    const lacquer = lit.add(specular.mul(shine).mul(occlusion)).add(room.mul(fresnel).mul(shine.mul(0.6)))
    // Lacquered glass shines with a sharp highlight over its color; mirrored glass takes the color of what it mirrors.
    const highlight = specular.mul(0.15).add(keyColor.mul(normal.dot(key.add(view).normalize()).max(0).pow(300).mul(10)))
    const mirror = albedo.mul(room.mul(1.6).add(specular.mul(3)).add(diffuse.mul(0.35))).add(highlight.mul(albedo).mul(2))
    const baubleShade = mix(lit.mul(1.1).add(highlight).add(room.mul(fresnel)), mirror, metallic)
    const surface = select(kind.equal(kinds.bauble), baubleShade, mix(lacquer, mirror.mul(0.6).add(lacquer.mul(0.4)), metallic.mul(0.6))).add(warm.mul(sparkle.mul(3)))
    // The star on top: a five-pointed star of polished gold facing whoever looks in, its points beveled along their spines, glowing and throwing out rays that turn slowly and twinkle.
    const facingStar = eye.sub(starCenter).normalize()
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
    const sa = globeDirection.x.mul(globeDirection.x).add(globeDirection.z.mul(globeDirection.z)).max(1e-5).toVar('christmasShellA')
    const sb = globeOrigin.x.mul(globeDirection.x).add(globeOrigin.z.mul(globeDirection.z)).toVar('christmasShellB')
    /** The flake where the ray crosses the shell `index` on the near side or the far side, `side`. */
    const flakeOn = (index: number, side: -1 | 1): FillLayer => {
      const shell = snowShells[index]
      const sc = globeOrigin.x.mul(globeOrigin.x).add(globeOrigin.z.mul(globeOrigin.z)).sub(shell.radius ** 2)
      const sdisc = sb.mul(sb).sub(sa.mul(sc))
      const sroot = sdisc.max(0).sqrt()
      const cell = 1 / shell.rows
      const cellAlong = Math.PI * 2 * shell.radius / shell.around
      const flakeDepth = sb.negate().add(sroot.mul(side)).div(sa).toVar()
      const on = globeOrigin.add(globeDirection.mul(flakeDepth)).toVar()
      // how wide a pixel is where the ray crosses the shell, found for every pixel, since only then may its neighbors’ tell
      const footprint = fwidth(on).length().max(1e-5).toVar()
      const covered = float(0).toVar()
      const color = vec3(0).toVar()
      // Only where the ray crosses the shell before it meets anything does a flake show.
      If(sdisc.greaterThan(0).and(flakeDepth.greaterThan(0)).and(flakeDepth.lessThan(depth)), () => {
        const u = atan(on.z, on.x).add(time.mul(0.04 * (index % 2 ? 1 : -1))).mul(shell.around / (Math.PI * 2))
        const v = on.y.add(time.mul(shell.fall)).div(cell)
        const grid = vec2(u, v).floor()
        const wrapped = vec2(grid.x.sub(grid.x.div(shell.around).floor().mul(shell.around)), grid.y)
        const seed = hash3(vec3(wrapped, index * 5.17 + 1.3))
        // Each flake rocks to and fro as it sinks, like a feather.
        const sway = vec2(time.mul(seed.x.mul(0.8).add(0.6)).add(seed.z.mul(30)).sin().mul(0.18), 0)
        const centered = seed.xy.mul(0.36).add(0.32).add(sway)
        const offset = vec2(u, v).fract().sub(centered).mul(vec2(cellAlong, cell))
        const share = seed.z.div(flakeShare)
        const reach = float(shell.size * cell).mul(share.pow(3).mul(1.3).add(0.3))
        const incidence = sroot.div(sa.sqrt().mul(shell.radius))
        const present = select(share.lessThan(1), float(1), float(0)).mul(smoothstep(0.25, 0.6, incidence)).mul(side < 0 ? 1 : 0.6)
        // soft at its rim, like a flake slightly out of focus, but never softer than a pixel
        const flake = smoothstep(reach.add(footprint.mul(0.5)), reach.mul(0.25).min(reach.sub(footprint.mul(0.5)).max(0)), offset.length()).mul(present)
        covered.assign(flake.mul(seed.y.mul(0.45).add(0.45)))
        // Lit warm by the lights, brightest near the tree.
        const glow = float(0.25).div(on.xz.lengthSq().add(0.25))
        color.assign(mix(snow.mul(0.8), warm, glow.mul(0.4)).mul(glow.mul(0.5).add(0.45)))
      })
      return {
        depth: flakeDepth,
        coverage: covered,
        color,
      }
    }
    // A straight ray crosses the shells’ near sides from the outside in and their far sides from the inside out, so the flakes lie in that order along it, and each covers what lies behind it as it comes; the star, which rolls with the ball, is sorted in among them by its depth, and whatever the ray met lies behind all of them, as nothing beyond it shows. All of them shine through a faint warm haze round the star and the lights.
    const radiance = warm.mul(0.004).mul(depth).toVar('christmasRadiance')
    const transmittance = float(1).toVar('christmasTransmittance')
    const cover = (layer: Pick<FillLayer, 'color' | 'coverage'>) => {
      radiance.addAssign(layer.color.mul(layer.coverage.mul(transmittance)))
      transmittance.mulAssign(layer.coverage.oneMinus())
    }
    const starShown = float(0).toVar('christmasStarShown')
    const shells = snowShells.keys().toArray()
    const crossings = [...shells.toReversed().map(index => [index, -1] as const), ...shells.map(index => [index, 1] as const)]
    for (const [index, side] of crossings) {
      const layer = flakeOn(index, side)
      const starFirst = starDepth.lessThan(layer.depth).and(starShown.lessThan(0.5))
      cover({
        color: starColor,
        coverage: select(starFirst, starCoverage, float(0)),
      })
      starShown.assign(select(starFirst, float(1), starShown))
      cover(layer)
    }
    cover({
      color: starColor,
      coverage: select(starShown.lessThan(0.5), starCoverage, float(0)),
    })
    cover({
      color: surface,
      coverage: select(hit, float(1), float(0)),
    })
    // Beyond everything, the night of Christmas Eve on the far side of the glass, deep blue above and glowing warm low down, which keeps to the world like the snow.
    const exit = toGlobe(origin.add(direction.mul(length))).toVar('christmasExit')
    const sky = mix(burgundy.mul(0.2), night.mul(0.9), smoothstep(-0.6, 0.5, exit.y))
    return {
      radiance: radiance.add(halos).add(starHalo).add(sky.mul(transmittance)),
      transmittance: transmittance.mul(0.15),
    }
  }
}
