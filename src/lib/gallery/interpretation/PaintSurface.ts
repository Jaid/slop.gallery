import type {GazedWork} from './Gaze.ts'
import type {Node, Vector3Like} from 'three/webgpu'

import {atan, clamp, cos, exp, float, Fn, fwidth, If, Loop, max, min, mix, positionGeometry, screenUV, select, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4, viewportSharedTexture} from 'three/tsl'
import {BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, Vector2, Vector4} from 'three/webgpu'

import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import feel from './feel.ts'
import {lightOf} from './light.ts'
import {cameraAt, flat, key, onScreen} from './paint.ts'

/** how far round the place the eye breaks it the painting moves, in the eye’s radii */
const reach = 7.5
/** how many rings of vertices the patch has from its middle to its rim, denser toward the middle, and how many sides each */
const [rings, sides] = [84, 96]
/** how far in front of the image the patch lies, in meters: over the curator’s spot, which lies 3 mm in front of it */
const lift = 0.0045
/** how many even steps a view into a dent of the paint takes toward where it meets it, and how many times it halves the last one */
const [sinking, closing] = [12, 5]
/** how far apart the slope of the paint is measured, in the eye’s radii */
const apart = 0.03
/** how far inside the image’s edges, which hold it, the painting moves freely, in the eye’s radii */
const held = 1.2

/** a ring wave: how far its front ran, how high it stands, how far apart its crests lie and how far the train reaches either way, in the eye’s radii */
export type Wave = readonly [front: number, height: number, length: number, width: number]
/** how the painting moves and shines, each left out as at rest; lengths are in the eye’s radii, heights out of the image, less than 0 into it */
export type PaintState = Partial<{
  /** three spiral arms: how high they stand and how far round they turned, in radians */
  arms: readonly [height: number, turned: number]
  /** a swell round the middle, how high and how wide */
  bump: readonly [height: number, width: number]
  /** where the paint clings to the eye standing halfway out of it: how far from the middle and how high it climbs */
  collar: readonly [radius: number, height: number]
  /** the eye’s light shining through the paint in the middle: how brightly and how wide */
  core: readonly [brightness: number, width: number]
  /** how dark the crease between two lids shows along the slit */
  crease: number
  /** how brightly the crests of the waves glow in the gaze’s light */
  crest: number
  /** how far the paint bends the view like water, by its slope, or less than 0 for how far the picture stretches with it like a skin */
  refraction: number
  /** how strongly its slopes catch the light, 1 unless told otherwise */
  relief: number
  /** how far the eye pushes the painting out like a skin stretched over it: how high the skin’s peak stands, or less than 0 pushed in from the front, and how closely it hugs the eye, from about 0.3 for a taut canvas’ wide tent to 0.7 for a lid */
  skin: readonly [peak: number, hug: number]
  /** the slit the painting opens in, shaped like a pair of lids: how far it reaches to either corner and how far either lid stands from its middle */
  slit: readonly [width: number, height: number]
  /** how dark a hole in the middle shows and how wide it is */
  throat: readonly [darkness: number, width: number]
  /** how far the picture turns round the middle, in radians, and how wide */
  twist: readonly [turned: number, width: number]
  waves: ReadonlyArray<Wave>
  /** how wet it glints */
  wet: number
}>

/** Which vertex of the patch lies on the `ring` on its `side`, its middle on ring 0. */
const vertexAt = (ring: number, side: number) => (ring === 0 ? 0 : 1 + (ring - 1) * sides + side % sides)
/** A disc of radius `reach` in the xy plane, its rings denser toward the middle. */
function patchGeometry() {
  const positions = [0, 0, 0]
  const indices: Array<number> = []
  for (let ring = 1; ring <= rings; ring++) {
    const radius = reach * (ring / rings) ** 1.35
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2
      positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      if (ring > 0) {
        indices.push(vertexAt(ring, side), vertexAt(ring + 1, side), vertexAt(ring, side + 1))
      }
      indices.push(vertexAt(ring, side + 1), vertexAt(ring + 1, side), vertexAt(ring + 1, side + 1))
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  return geometry
}
/** A bell round the middle, 1 there and fallen to 1/e `width` from it. */
const round = (r: Node<'float'>, width: Node<'float'>) => exp(r.div(width).pow2().negate())
/** How high the wave `train` tells of stands `r` from the middle, lower the farther out, see {@link Wave}. */
function wave(r: Node<'float'>, train: Node<'vec4'>) {
  const behind = r.sub(train.x)
  return cos(behind.mul(Math.PI * 2).div(train.z)).mul(round(behind, train.w)).mul(train.y).div(r.mul(0.25).add(1).sqrt())
}
/** The skin the painting makes stretched over a ball of radius 1 whose tip pushes it `peak` out: how far out the ball’s middle lies, how far from the middle the skin leaves the ball, how high it stands there and how quickly it falls off from there, meeting the ball without a kink; the closer it hugs, the farther round the ball it clings and the quicker it falls off. */
function drape(peak: number, hug: number, into: Vector4) {
  if (peak < 1e-3) {
    return into.set(0, 0, 0, 1)
  }
  const contact = peak < 1 ? hug * Math.sqrt(2 * peak - peak * peak) : hug + 0.1 * Math.min(1, peak - 1)
  const cap = Math.sqrt(1 - contact * contact)
  const level = peak - 1 + cap
  return into.set(peak - 1, contact, level, level * cap / contact)
}

/**
 * A round patch of a work’s painting that moves as if it were liquid or a skin: it swells, dents, runs waves, climbs the eye standing in it, stretches over the eye behind it, opens like a pair of lids and whirls down a drain, in the painting’s own colors as they are lit where it hangs, which it takes off the view behind it, bent along, shaded and glinting by its slope.
 * Whatever stands out of the image is modeled, so it shows from aside; dents, which would lie behind the image, are looked into through it. At rest, and toward its rim and the image’s edges, it shows the painting as it is, so it never shows where it ends.
 * It lies in the work’s space, scaled by the eye’s radius. It draws at a scale of 0 until told, so it compiles its pipeline along with the eye, and not at all once an arrival told it to rest.
 */
export default class PaintSurface extends Mesh<BufferGeometry, MeshBasicNodeMaterial> {
  readonly uniforms = {
    arms: uniform(new Vector2),
    /** the eye that hides the painting behind it: its middle and its radius, 0 for none */
    ball: uniform(new Vector4),
    bump: uniform(new Vector2(0, 1)),
    collar: uniform(new Vector2),
    /** the light of the gaze */
    color: uniform(new Color(lightOf(feel.light).color)),
    core: uniform(new Vector2(0, 1)),
    crease: uniform(0),
    crest: uniform(0),
    /** how deep the paint is dented at most */
    deep: uniform(0),
    /** how far the image reaches from the middle: left, right, down and up */
    edges: uniform(new Vector4(9, 9, 9, 9)),
    first: uniform(new Vector4(0, 0, 1, 1)),
    /** how far in front of the image the patch lies */
    gap: uniform(0),
    /** how far the frame’s lip stands out in front of the image */
    lip: uniform(0),
    refraction: uniform(0),
    relief: uniform(1),
    second: uniform(new Vector4(0, 0, 1, 1)),
    /** which way the skin is pushed, 1 out, −1 in, 0 not at all */
    side: uniform(0),
    skin: uniform(new Vector4(0, 0, 0, 1)),
    slit: uniform(new Vector2(1, 0)),
    throat: uniform(new Vector2(0, 1)),
    twist: uniform(new Vector2(0, 1)),
    wet: uniform(0),
  }

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      // Its near side hides its far one.
      depthWrite: true,
      // Where it shows nothing, like past the image’s edges, it leaves the depth alone too, or the wall round the frame would lose its ambient occlusion in the shape of the patch.
      alphaTest: 0.004,
      fog: false,
      toneMapped: false,
    })
    material.name = 'gaze-paint'
    // It lies over the work’s image, whose normal and motion stay as they are.
    material.mrtNode = new TransparentSpriteOutputsNode
    super(patchGeometry(), material)
    this.name = 'gaze-paint'
    const {arms, ball, bump, collar, color, core, crease, crest, deep, edges, first, gap, lip, refraction, relief, second, side, skin, slit, throat, twist, wet} = this.uniforms
    /** how far inside the image’s edges the point lies */
    const inside = (p: Node<'vec2'>) => min(min(p.x.add(edges.x), edges.y.sub(p.x)), min(p.y.add(edges.z), edges.w.sub(p.y)))
    const waves = (r: Node<'float'>) => wave(r, first).add(wave(r, second))
    /** how high the paint stands at the point, less than 0 where it is dented */
    const height = (p: Node<'vec2'>) => {
      const r = p.length()
      const cap = skin.x.add(r.mul(r).oneMinus().max(0).sqrt())
      const falling = skin.z.mul(exp(r.sub(skin.y).div(skin.w).negate()))
      const skinned = select(r.lessThan(skin.y), cap, falling).mul(side)
      const swollen = bump.x.mul(round(r, bump.y))
      const clinging = collar.y.mul(exp(r.sub(collar.x).max(0).div(-0.32)))
      const spiral = cos(atan(p.y, p.x).mul(3).add(r.add(0.35).log().mul(5)).add(arms.y)).mul(arms.x).mul(round(r, float(2.6))).mul(smoothstep(0.1, 0.9, r))
      // The image’s edges hold it, and it calms toward the rim.
      return skinned.add(swollen).add(clinging).add(spiral).add(waves(r)).mul(smoothstep(0, held, inside(p))).mul(smoothstep(reach, reach * 0.7, r))
    }
    const laid = vec3(positionGeometry.xy, height(positionGeometry.xy).max(0))
    material.positionNode = laid
    const at = varying(laid)
    const shown = Fn(() => {
      const camera = cameraAt().toVar('paintCamera')
      const ray = at.sub(camera).normalize().toVar('paintRay')
      // Into a dent, the view runs on behind the image until it meets the paint there, as deep as that is at most.
      const way = ray.xy.div(ray.z.negate().max(0.25)).toVar('paintWay')
      const sunk = float(0).toVar('paintSunk')
      const step = deep.div(sinking).toVar('paintStep')
      const sink = () => {
        const next = sunk.add(step)
        sunk.assign(select(height(at.xy.add(way.mul(next))).lessThan(next.negate()), next, sunk))
      }
      If(deep.greaterThan(0), () => {
        Loop(sinking, sink)
        Loop(closing, () => {
          step.mulAssign(0.5)
          sink()
        })
      })
      const seen = at.xy.add(way.mul(sunk)).toVar('paintSeen')
      const level = height(seen).toVar('paintLevel')
      const slope = vec2(height(seen.add(vec2(apart, 0))).sub(level), height(seen.add(vec2(0, apart))).sub(level)).div(apart).clamp(-3, 3).toVar('paintSlope')
      const r = seen.length().toVar('paintAway')
      // What of the painting shows there: turned round the middle and bent as by water.
      const turned = twist.x.mul(round(r, twist.y))
      const picture = vec2(seen.x.mul(cos(turned)).sub(seen.y.mul(sin(turned))), seen.x.mul(sin(turned)).add(seen.y.mul(cos(turned)))).sub(slope.mul(refraction)).toVar('paintPicture')
      // Turned in from past the image’s edges, the picture folds back in there, or where the point itself lies if that is closer to the edge, so at rest it stays put up to the very edges. Seen from aside, the frame’s lip hides the image’s near edge, and by as much as the patch lies in front of the image, the frame shows through it before its far one.
      const aside = ray.xy.div(ray.z.min(-0.25)).toVar('paintAside')
      const before = max(aside.negate().mul(lip), aside.mul(gap)).add(0.1).toVar('paintBefore')
      const after = max(aside.mul(lip), aside.negate().mul(gap)).add(0.1).toVar('paintAfter')
      const [left, right] = [edges.x.sub(before.x).max(seen.x.negate()), edges.y.sub(after.x).max(seen.x)]
      const [down, above] = [edges.z.sub(before.y).max(seen.y.negate()), edges.w.sub(after.y).max(seen.y)]
      picture.assign(vec2(right.sub(right.sub(picture.x.add(left).abs().sub(left)).abs()), above.sub(above.sub(picture.y.add(down).abs().sub(down)).abs())))
      const bent = screenUV.add(onScreen(flat(picture)).sub(onScreen(at)))
      const view = viewportSharedTexture(bent.clamp(0.001, 0.999))
      // Where the eye, its cornea and all, stands before that bit of the painting, whatever shows right behind the paint stands in for it.
      const course = flat(picture).sub(camera)
      const nearest = clamp(ball.xyz.sub(camera).dot(course).div(course.dot(course)), 0, 1)
      const miss = camera.add(course.mul(nearest)).distance(ball.xyz)
      const hidden = smoothstep(ball.w.mul(1.34), ball.w.mul(1.2), miss).mul(select(ball.w.greaterThan(0), float(1), float(0)))
      const paint = mix((view as unknown as Node<'vec4'>).rgb, texture(view.value, screenUV).rgb, hidden).toVar('paintColor')
      // Lit by its slope against the flat painting’s own light, a dent a little darker, glinting where it is wet.
      const light = vec3(...key).normalize()
      const normal = vec3(slope.negate(), 1).normalize().toVar('paintNormal')
      const shade = normal.dot(light).max(0).div(light.z).sub(1).mul(relief.mul(0.72)).add(1).max(0.12).mul(exp(level.min(0).mul(0.45)))
      const half = light.sub(ray).normalize()
      const glint = normal.dot(half).max(0).pow(70).sub(half.z.max(0).pow(70)).max(0)
      const sheen = normal.dot(ray).negate().clamp(0, 1).oneMinus().pow(3).sub(ray.z.negate().clamp(0, 1).oneMinus().pow(3)).max(0)
      const brightness = paint.dot(vec3(0.3, 0.55, 0.15))
      const wetness = glint.mul(0.9).add(sheen.mul(0.25)).mul(wet).mul(brightness.mul(1.6).add(0.12))
      // The gaze’s light: along the crests and through the paint in the middle.
      const crests = waves(r).max(0).mul(crest)
      const glowing = core.x.mul(round(r, core.y))
      const dark = throat.x.mul(exp(r.div(throat.y).pow(4).negate()))
      // Between the lids nothing of it shows; a crease runs along them.
      const lid = slit.y.mul(float(1).sub(at.x.div(slit.x).pow2())).toVar('paintLid')
      const within = lid.sub(at.y.abs()).toVar('paintWithin')
      const open = select(slit.y.greaterThan(0), within.div(fwidth(within).max(1e-4)).add(0.5).clamp(0, 1), float(0))
      // Beside the eye, the slit shows the dark behind the lids.
      const ahead = ball.xyz.sub(camera).toVar('paintAhead')
      const reached = ahead.dot(ray)
      const beside = ahead.sub(ray.mul(reached)).length().toVar('paintBeside')
      const met = camera.z.add(ray.z.mul(reached.sub(ball.w.mul(ball.w).sub(beside.mul(beside)).max(0).sqrt())))
      const eyed = smoothstep(ball.w, ball.w.mul(0.97), beside).mul(smoothstep(0, 0.04, met))
      const creased = exp(at.y.abs().sub(lid.max(0)).max(0).div(-0.055)).mul(smoothstep(slit.x, slit.x.mul(0.8), at.x.abs())).mul(crease)
      const lit = paint.mul(shade).add(wetness).mul(creased.mul(0.85).oneMinus()).mul(dark.oneMinus()).add(color.mul(crests.add(glowing)))
      const rim = smoothstep(reach, reach * 0.8, at.xy.length()).mul(smoothstep(0, 0.12, inside(at.xy)))
      const socket = mix(vec3(0.02, 0.004, 0.005), vec3(0.09, 0.02, 0.02), smoothstep(slit.x.mul(0.6), slit.x, at.x.abs())).mul(brightness.mul(2).add(0.4))
      return vec4(mix(max(lit, 0), socket, open), rim.mul(open.mul(eyed).oneMinus()))
    })().toVar('paintShown')
    material.colorNode = shown.rgb
    material.opacityNode = shown.a
    // Over the spot the eye lights, under its beam.
    this.renderOrder = 0.5
    // The vertex shader lays it out.
    this.frustumCulled = false
    this.castShadow = false
    this.raycast = () => {}
    this.scale.setScalar(0)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Leaves the painting as it is. */
  rest() {
    this.visible = false
    this.scale.setScalar(0)
  }

  /** Moves the painting of `work` round `at` on its image, in the work’s space, for an eye `radius` meters, as told, the eye at `eye`, `size` meters, hiding what is behind it, unless it doesn’t show. */
  show(work: GazedWork, at: Vector3Like, radius: number, eye: Vector3Like, size: number, {arms = [0, 0], bump = [0, 1], collar = [0, 0], core = [0, 1], crease = 0, crest = 0, refraction = 0, relief = 1, skin: [peak, hug] = [0, 0.7], slit = [1, 0], throat = [0, 1], twist = [0, 1], waves = [], wet = 0}: PaintState) {
    const {uniforms} = this
    this.visible = true
    this.position.set(at.x, at.y, at.z + lift)
    this.scale.setScalar(radius)
    uniforms.edges.value.set((work.width / 2 + at.x) / radius, (work.width / 2 - at.x) / radius, (work.height / 2 + at.y) / radius, (work.height / 2 - at.y) / radius)
    uniforms.gap.value = lift / radius
    uniforms.lip.value = Math.max(0, work.front - work.imageDepth) / radius
    const out = (eye.z - at.z) / radius
    // Wholly behind the image, it hides nothing.
    uniforms.ball.value.set((eye.x - at.x) / radius, (eye.y - at.y) / radius, out, out > -size / radius ? size / radius : 0)
    uniforms.arms.value.set(...arms)
    uniforms.bump.value.set(...bump)
    uniforms.collar.value.set(...collar)
    uniforms.core.value.set(...core)
    uniforms.crease.value = crease
    uniforms.crest.value = crest
    uniforms.refraction.value = refraction
    uniforms.relief.value = relief
    uniforms.side.value = Math.abs(peak) < 1e-3 ? 0 : Math.sign(peak)
    drape(Math.abs(peak), hug, uniforms.skin.value)
    uniforms.deep.value = Math.max(0, -bump[0]) + Math.max(0, -peak) + Math.max(0, -collar[1]) + Math.abs(arms[0]) + waves.reduce((sum, [, height]) => sum + Math.abs(height), 0)
    uniforms.slit.value.set(...slit)
    uniforms.throat.value.set(...throat)
    uniforms.twist.value.set(...twist)
    uniforms.first.value.set(...waves[0] ?? [0, 0, 1, 1])
    uniforms.second.value.set(...waves[1] ?? [0, 0, 1, 1])
    uniforms.wet.value = wet
  }
}
