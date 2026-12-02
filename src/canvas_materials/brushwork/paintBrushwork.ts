import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, cos, float, Fn, If, Loop, luminance, mix, mx_cell_noise_vec3, mx_noise_float, sin, texture, uv, vec2, vec3, vec4} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the painter laid the strokes: the material’s fields */
export type BrushworkKnobs = {
  /** how much each stroke carries one color of its own, the picture’s where it starts, from the picture as it is at 0 to strokes of one color each at 1 */
  dabbing: Amount
  /** how high the paint stands, against what it was made with */
  depth: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how far apart the strokes start, in meters, one in each square this wide */
export const strokePitch = 0.016
/** how long and how wide a stroke is at most, against the pitch: long enough to overlap its neighbors, short enough that, starting at least 0.3 of a square in from its edges, it never reaches past the 3 × 3 squares round a point, which lie 1.3 squares from it, its curve included */
const strokeLength = 1.6
const strokeWidth = 0.32
/** how far apart the bristles’ grooves run across a stroke, in meters */
export const bristleSpacing = 0.0011
/** how far apart the canvas threads run where the paint left it bare, in meters */
export const threadSpacing = 0.0009
/** how high a stroke’s ridges stand along its sides, and how deep its bristles groove it, in meters */
const ridgeHeight = 0.00012
const grooveDepth = 0.00006
/** how far apart the picture is read round a stroke’s start to find its contours, in meters */
const contourSpan = 0.007
/** how far from its start a stroke reaches at most, its head, width and curve included, against the pitch */
const strokeReach = 1.3
/** where the hatching’s slowly turning direction is read from the noise */
const seedOffset = 7.3
/** how wide a stroke’s ridges are, in meters, which they fade out by from afar */
export const ridgeSpan = 0.0025

/** one stroke of the brush: how much of it covers the point, where on it the point lies and which way it runs */
type Stroke = {
  across: Float
  along: Vec2
  cover: Float
  halfWidth: Float
  progress: Float
  start: Vec2
  stream: Node<'vec3'>
}

/**
 * Oil paint laid on with a bristle brush, as a painter would redo the picture: short strokes, two starting in each square of a lattice, each along the picture’s contours where it starts and carrying the color there, which overlap in an order of their own.
 *
 * A stroke is a dab with a rounded head that thins toward its tail, where the brush ran dry and its bristles broke up. The bristles groove it along its length and push the paint up into ridges along its sides, all with exact slopes, so they catch the lamps without screen-space derivatives; between strokes, the thin underpainting shows on the canvas. Grooves and threads fade out before they could shimmer.
 */
export default function paintBrushwork(material: MeshPhysicalNodeMaterial, {fine, footprint, image, map, position, uvPerMeter}: CanvasSurface, knobs: BrushworkKnobs) {
  // Read at the pixel’s own footprint, whose derivatives are those of the image plane, rather than its own, which jump where the stroke a pixel reads changes and would read a blurrier level of the image along every such edge.
  const picture = (at: Vec2, span: Vec2) => texture(map, at).grad(vec2(span.x, 0), vec2(0, span.y))
  /** The stroke that starts in the square `cell`, as it covers the point, by the pixel’s footprint on the plane and how clearly the bristles show. */
  const strokeOf = (cell: Vec2, layer: Float, pixel: Float, bristles: Float): Stroke => {
    const random = mx_cell_noise_vec3(vec3(cell, layer.mul(4).add(21)))
    const stream = mx_cell_noise_vec3(vec3(cell, layer.mul(4).add(22)))
    const start = cell.add(random.xy.mul(0.4).add(0.3)).mul(strokePitch)
    // The way the picture’s contours run where the stroke starts, across its luminance’s slope, read over a few millimeters.
    const at = uv().add(start.sub(position).mul(uvPerMeter))
    const reach = uvPerMeter.mul(contourSpan)
    const tone = (offset: Vec2) => luminance(picture(at.add(offset), reach).rgb)
    const slope = vec2(tone(vec2(reach.x, 0)).sub(tone(vec2(reach.x.negate(), 0))), tone(vec2(0, reach.y)).sub(tone(vec2(0, reach.y.negate()))))
    const wander = random.z.sub(0.5)
    // Where the picture is flat, the painter hatches along a slowly turning direction of their own, so neighboring strokes run nearly alike.
    const hatching = mx_noise_float(start.mul(6).add(seedOffset)).mul(Math.PI * 1.5).add(wander.mul(0.35))
    const contour = slope.y.atan(slope.x).add(Math.PI / 2).add(wander.mul(0.5))
    const steep = slope.length().smoothstep(0.012, 0.04)
    const angle = mix(hatching, contour, steep)
    const along = vec2(cos(angle), sin(angle))
    const from = position.sub(start)
    const u = from.dot(along)
    // Swept along a slight curve, one way or the other, as a wrist turns.
    const v = from.dot(vec2(along.y.negate(), along.x)).sub(u.mul(u).mul(random.z.sub(0.5).mul(28)))
    const length = stream.x.mul(0.55).add(0.45).mul(strokeLength * strokePitch)
    const width = stream.y.mul(0.4).add(0.6).mul(strokeWidth * strokePitch)
    const progress = u.div(length).add(0.5)
    // Full at its rounded head, thinning toward its tail.
    const halfWidth = width.mul(progress.clamp().mul(-0.45).add(1))
    const capsule = vec2(u.add(length.mul(0.5)).min(0).add(u.sub(length.mul(0.5)).max(0)), v).length()
    const inside = insideBy(capsule.sub(halfWidth), pixel)
    // Toward its tail the brush runs dry and its bristles break up into streaks.
    const streaks = mx_noise_float(vec2(v.div(bristleSpacing * 1.6), stream.z.mul(97))).mul(0.5).add(0.5)
    const dry = progress.smoothstep(0.5, 1.05).mul(streaks.mul(bristles).add(bristles.oneMinus().mul(0.5)))
    return {
      across: v,
      along,
      cover: inside.mul(insideBy(dry.sub(0.42), pixel.div(bristleSpacing).mul(0.3).max(0.08))),
      halfWidth,
      progress,
      start,
      stream,
    }
  }
  // The topmost stroke covering the point, by an order of their own.
  // In a function of its own, so the pixel’s footprint is taken before any branch, where its derivatives would be undefined, and only strokes that could reach the point are worked out.
  const topmost = Fn(() => {
    const pixel = footprint.toVar('brushworkSearchPixel')
    const bristles = fine(bristleSpacing).toVar('brushworkSearchBristles')
    const base = position.div(strokePitch).floor().toVar()
    const top = vec4(0, 0, 0, -1).toVar()
    // Two strokes start in every square, so they crowd and overlap.
    Loop(18, ({i}) => {
      const square = i.div(2)
      const layer = float(i.mod(2))
      const cell = base.add(vec2(float(square.mod(3)), float(square.div(3))).sub(1))
      const start = cell.add(mx_cell_noise_vec3(vec3(cell, layer.mul(4).add(21))).xy.mul(0.4).add(0.3)).mul(strokePitch)
      If(position.sub(start).length().lessThan(strokeReach * strokePitch), () => {
        const stroke = strokeOf(cell, layer, pixel, bristles)
        If(stroke.cover.greaterThan(0.5).and(stroke.stream.z.greaterThan(top.w)), () => {
          top.assign(vec4(cell, layer, stroke.stream.z))
        })
      })
    })
    return top
  })().toVar('brushworkTop')
  const pixel = footprint.toVar('brushworkPixel')
  const stroke = strokeOf(topmost.xy, topmost.z, pixel, fine(bristleSpacing))
  const painted = topmost.w.greaterThanEqual(0).select(stroke.cover, float(0)).toVar('brushworkPainted')
  // The stroke carries the color where it started, mixed with the picture below by how much it dabs.
  // Averaged over about the stroke’s width, as a loaded brush picks up no single speck.
  const loaded = picture(uv().add(stroke.start.sub(position).mul(uvPerMeter)), uvPerMeter.mul(strokeWidth * strokePitch)).rgb
  const paint = mix(image, loaded, amountNode(knobs.dabbing))
  // Its sides pushed up into ridges, the bristles grooving it along its length, steeper the closer to its edge, exact slopes across it.
  const side = stroke.across.div(stroke.halfWidth.max(1e-6)).clamp(-1, 1)
  const ridgeSlope = side.mul(side).mul(side).mul(4).mul(ridgeHeight).div(stroke.halfWidth.max(1e-6))
  // Each brush’s bristles of a spacing of their own, some pressing deeper than others.
  const spacing = stroke.stream.x.mul(0.6).add(0.7)
  const groovePhase = stroke.across.div(spacing.mul(bristleSpacing)).add(stroke.stream.x.mul(9))
  const pressure = mx_noise_float(vec2(groovePhase.mul(0.5), stroke.stream.y.mul(31))).mul(0.6).add(0.7)
  const grooveSlope = groovePhase.mul(2 * Math.PI).cos().mul(pressure).div(spacing).mul(grooveDepth * 2 * Math.PI / bristleSpacing).mul(fine(bristleSpacing * 0.7))
  const normal = vec2(stroke.along.y.negate(), stroke.along.x)
  const height = amountNode(knobs.depth)
  // From afar, where a stroke spans a few pixels, its ridges would glint like scales, so they settle flat.
  const slope = normal.mul(ridgeSlope.mul(fine(ridgeSpan)).add(grooveSlope)).mul(painted).mul(height)
  // Between strokes, the thin underpainting over the canvas, its weave fading out from afar.
  const weave = position.div(threadSpacing).mul(2 * Math.PI).sin().mul(fine(threadSpacing))
  const canvas = mix(image, color(hsl.integer(70, 20, 80)).mul(luminance(image)), 0.3).mul(weave.x.mul(weave.y).mul(0.1).add(0.93))
  material.colorNode = mix(canvas, paint.mul(stroke.progress.clamp().mul(-0.08).add(1.04)), painted)
  material.normalNode = slopeNormal(slope)
  material.roughnessNode = mix(float(0.85), mix(float(0.36), float(0.55), stroke.progress.clamp()), painted)
  material.clearcoatNode = painted.mul(0.2)
  material.clearcoatRoughness = 0.35
}
