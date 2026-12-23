import type {Node} from 'three/webgpu'

import {cameraPosition, float, modelWorldMatrixInverse, positionGeometry, transformNormalToView, uv, varying, vec2, vec3, vec4} from 'three/tsl'

import {knotCurve} from '../../../lib/knotCurve.ts'
import {TAU} from '../../../lib/TAU.ts'
import {knotCircumference, knotTubeRadius} from './tubeMetric.ts'

/** The knot looks the same after every third of a lap, so all corrections below repeat three times. */
const lobes = 3
type Series = ReadonlyArray<number>
/** Sine coefficients of what the arc length runs ahead of the mesh parameter by, both 0–1 per lap. Every correction is odd around a lobe’s tip, so sines are sufficient. */
const arcSeries: Series = [0.0163414, 0.0004098, -0.0000429, 0.0000042, -0.0000003]
/** The same the other way around: from the arc length back to the mesh parameter. */
const inverseArcSeries: Series = [-0.01621, 0.0020787, -0.0003477, 0.0000565, -0.0000062, -0.0000009, 0.000001, -0.0000005]
/** Winding of the mesh’s cross-section around the tube in turns, less its even share. */
const twistSeries: Series = [-0.041546, 0.0012068, 0.0095344, -0.0070264, 0.003077, -0.000736, -0.0001406, 0.0002733]
const evaluateSines = (x: Node<'float'>, series: Series) => {
  let sum: Node<'float'> = float(0)
  for (const [index, amplitude] of series.entries()) {
    sum = sum.add(x.mul(TAU * lobes * (index + 1)).sin().mul(amplitude))
  }
  return sum
}
/** Cross-section frame at a mesh UV. `across` points along increasing v, `normal` out of the tube. */
const frameAt = (tube: Node<'vec2'>) => {
  const angle = tube.x.mul(TAU * 2)
  const center = knotCurve(angle)
  const next = knotCurve(angle.add(0.01))
  const tangent = next.sub(center)
  const binormal = tangent.cross(next.add(center)).normalize()
  const frameNormal = binormal.cross(tangent).normalize()
  const around = tube.y.mul(TAU)
  const normal = binormal.mul(around.sin()).sub(frameNormal.mul(around.cos()))
  const across = binormal.mul(around.cos()).add(frameNormal.mul(around.sin()))
  return {
    across,
    center,
    normal,
    position: center.add(normal.mul(knotTubeRadius)),
  }
}
/**
 * The mesh UV runs up to 1.9× faster at the outer lobes than at the center and winds around the tube there. This maps it to an even chart: `x` is the arc length along the centerline and `y` the angle around the tube without that winding, both 0–1 per lap and seamless.
 */
export const uvToChart = (tube: Node<'vec2'>) => vec2(tube.x.add(evaluateSines(tube.x, arcSeries)), tube.y.add(evaluateSines(tube.x, twistSeries)))
/** Inverse of `uvToChart`. */
export const chartToUv = (chart: Node<'vec2'>) => {
  const u = chart.x.add(evaluateSines(chart.x, inverseArcSeries))
  return vec2(u, chart.y.sub(evaluateSines(u, twistSeries)))
}
/** Object-space point of the undisplaced tube at chart coordinates. */
export const chartToPosition = (chart: Node<'vec2'>) => frameAt(chartToUv(chart)).position
export type KnotChart = ReturnType<typeof knotChart>
/** Everything a fragment needs for drawing on, looking at and looking into the tube. All frame vectors are evaluated per vertex and in object space. */
export function knotChart() {
  const tube = uv()
  const chartVertex = uvToChart(tube)
  const step = 0.001
  const alongVertex = chartToPosition(chartVertex.add(vec2(step, 0))).sub(chartToPosition(chartVertex.sub(vec2(step, 0)))).div(step * 2)
  const frame = frameAt(tube)
  const chart = varying(chartVertex)
  const alongScaled = varying(alongVertex)
  const along = alongScaled.normalize()
  const normal = varying(frame.normal).normalize()
  const around = varying(frame.across).normalize()
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
  const toEye = eye.sub(positionGeometry)
  const distance = toEye.length()
  const view = toEye.div(distance)
  /** Unit vector to the viewer as (along, around, outward). */
  const viewLocal = vec3(view.dot(along), view.dot(around), view.dot(normal).max(0.02)).normalize()
  /** Object-space size of one chart unit in both directions. It breathes by about ±30% between the inside and the outside of a bend. */
  const size = vec2(alongScaled.length(), knotCircumference)
  const pixel = chart.fwidth().mul(size)
  return {
    along,
    around,
    chart,
    distance,
    eye,
    facing: viewLocal.z,
    normal,
    /** Footprint of one pixel on the surface in object units. Smooth everywhere, unlike the derivatives of anything looked up through parallax. */
    pixel: pixel.x.max(pixel.y).max(0.00001),
    size,
    view,
    viewLocal,
    /** Horizontal bearing of the viewer around the exhibit in radians, identical for all fragments. */
    bearing: eye.x.atan(eye.z),
    /** 1 when the viewer is nose to nose with this fragment, 0 beyond about two knot diameters. */
    near: distance.smoothstep(0.55, 2.7).oneMinus(),
    /** Distance between the viewer and the center of the exhibit, identical for all fragments. */
    eyeDistance: eye.length(),
  }
}
/** View-space normal of a relief from its slopes along and around the tube, both in object units per object unit. */
export const reliefNormal = ({along, around, normal}: KnotChart, slope: Node<'vec2'>) => transformNormalToView(normal.sub(along.mul(slope.x)).sub(around.mul(slope.y)).normalize()).normalize()
/** Direction of the sight line below a surface of the given index of refraction, as (along, around, inward). */
export const refractedView = ({viewLocal}: KnotChart, ior = 1.5) => {
  const lateral = viewLocal.xy.div(-ior)
  return vec3(lateral, float(1).sub(lateral.dot(lateral)).max(0.0001).sqrt())
}
/**
 * Where a ray entering the tube meets the coaxial shell `depth` below the surface. Unlike flat parallax this bends deeper layers with the tube. A ray refracted with index n reaches down to 1 − 1/n of the radius from any angle, which is a third of it for glass. Deeper shells are cut off near the silhouette.
 * @param inward ray direction as (along, around, inward)
 */
export const chartAtDepth = ({chart, size}: KnotChart, inward: Node<'vec3'>, depth: Node<'float'> | number) => {
  const shellRadius = float(knotTubeRadius).sub(depth)
  const spread = inward.y.mul(inward.y).add(inward.z.mul(inward.z)).max(0.0001)
  const halfway = inward.z.mul(knotTubeRadius)
  const discriminant = halfway.mul(halfway).sub(spread.mul(float(knotTubeRadius ** 2).sub(shellRadius.mul(shellRadius))))
  const travel = halfway.sub(discriminant.max(0).sqrt()).div(spread)
  const turn = inward.y.mul(travel).atan(float(knotTubeRadius).sub(inward.z.mul(travel)))
  return {
    chart: chart.add(vec2(inward.x.mul(travel).div(size.x), turn.div(TAU))),
    travel,
  }
}
/** Where a ray entering the tube leaves it again on the opposite wall. */
export const chartAcross = ({chart, size}: KnotChart, inward: Node<'vec3'>) => {
  const spread = inward.y.mul(inward.y).add(inward.z.mul(inward.z)).max(0.0001)
  const travel = inward.z.mul(knotTubeRadius * 2).div(spread).min(knotTubeRadius * 6)
  // Written without a quadrant-aware arctangent, so the result has no jump right behind the entry point and stays differentiable.
  const turn = float(Math.PI).sub(inward.y.div(inward.z.max(0.0001)).atan().mul(2))
  return {
    chart: chart.add(vec2(inward.x.mul(travel).div(size.x), turn.div(TAU))),
    travel,
  }
}
