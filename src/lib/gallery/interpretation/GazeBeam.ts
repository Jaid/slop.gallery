import {cameraFar, cameraNear, cameraPosition, cross, exp, float, Fn, Loop, min, mix, modelWorldMatrixInverse, mx_noise_float, perspectiveDepthToViewZ, positionGeometry, positionView, screenUV, select, uniform, varying, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, BackSide, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, Vector3} from 'three/webgpu'

import SharedViewportDepthNode from '#src/lib/rendering/SharedViewportDepthNode.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import feel from './feel.ts'
import {lightOf} from './light.ts'

/** how many points along a ray through the beam its light is gathered from */
const samples = 12
/** how far out from its axis the beam’s mesh reaches, in widths of its glow, which has faded to nothing there */
const shell = 2.8
/** how much brighter the beam is where it is narrow, as the power of how much narrower: it carries the same light through every slice at 2, as much brightness through every slice at 1 */
const concentration = 2
/** how much of its light the beam has left as it meets the work, which it fades to over its last quarter, so the spot it lights stays legible under it */
const meeting = 0.55
/** how many sides the beam’s mesh has */
const sides = 32
/** how much farther than the work at most the cone’s sides reach on their way to the work’s face, as a share of the beam’s length, for a beam nearly grazing it */
const overshoot = 1.6
/** A cone open at its narrow end, its axis along z from 0 to 1, a unit circle at either end and a cap on the wide one, whose faces look out, which the beam’s vertex shader lays out between the pupil and the spot. */
function coneGeometry() {
  const positions: Array<number> = []
  const indices: Array<number> = []
  for (const z of [0, 1]) {
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2
      positions.push(Math.cos(angle), Math.sin(angle), z)
    }
  }
  // The cap’s middle, where the axis meets it.
  positions.push(0, 0, 1)
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides
    indices.push(side, next, sides + side, next, sides + next, sides + side, sides * 2, sides + side, sides + next)
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  return geometry
}

/**
 * The curator’s gaze as a beam of soft light from the pupil to the spot it looks at, widening on its way: a glow fading out from its axis like a Gaussian, gathered along each ray through it as far as the ray gets before anything opaque stops it, so it thickens where the view runs along it and thins out where it crosses, brightest where it is narrow, with dust drifting through it and the light streaming from the eye to the work.
 * Its mesh is a cone laid out between `from` and `to` by the vertex shader, in its parent’s space, so the mesh stays at its parent’s origin, its sides running on until they meet the work’s face, where it is capped. It draws its inside only, which shows wherever the beam does, also with the camera in it, without testing depth: each ray stops where the depth of the opaque scene, copied as the beam draws, says it does.
 */
export default class GazeBeam extends Mesh<BufferGeometry, MeshBasicNodeMaterial> {
  readonly uniforms = {
    /** seconds, which the dust drifts and the light streams by */
    clock: uniform(0),
    /** the light it glows in */
    color: uniform(new Color(lightOf(feel.light).color)),
    /** how wide its glow is where it meets the work, in meters, the distance from its axis at which it fades to 1/e */
    end: uniform(0.05),
    /** how bright it is, 0 for nothing */
    energy: uniform(0),
    /** where it starts, in the pupil */
    from: uniform(new Vector3),
    /** how much dust drifts in it */
    haze: uniform(0.7),
    /** how wide its glow is as it leaves the pupil, in meters */
    start: uniform(0.005),
    /** how far in front of its parent’s origin the face of the work lies, which the beam’s sides run on to */
    surface: uniform(0),
    /** where it ends, on the work */
    to: uniform(new Vector3(0, 0, -1)),
  }

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      side: BackSide,
    })
    material.blending = AdditiveBlending
    material.name = 'gaze-beam'
    material.mrtNode = new TransparentSpriteOutputsNode
    super(coneGeometry(), material)
    this.name = 'gaze-beam'
    const {clock, color, end, energy, from, haze, start, surface, to} = this.uniforms
    const course = to.sub(from)
    const length = course.length().max(1e-4)
    const direction = course.div(length).toVar('beamDirection')
    const helper = select(direction.y.abs().lessThan(0.95), vec3(0, 1, 0), vec3(1, 0, 0))
    // Across the axis, in that order, so the cone’s faces keep looking out.
    const side = cross(direction, helper).normalize()
    const up = cross(direction, side)
    const around = side.mul(positionGeometry.x).add(up.mul(positionGeometry.y))
    const leaving = from.add(around.mul(start.mul(shell)))
    const arriving = to.add(around.mul(end.mul(shell)))
    // Each side runs on, or stops short, to meet the work’s face, unless it turns away from it.
    const toward = arriving.z.sub(leaving.z)
    const reach = select(toward.lessThan(-1e-4), surface.sub(leaving.z).div(toward.min(-1e-4)).clamp(0.05, overshoot), float(1))
    const laid = mix(leaving, arriving, positionGeometry.z.mul(reach))
    material.positionNode = laid
    const at = varying(laid)
    const opaque = perspectiveDepthToViewZ(new SharedViewportDepthNode(screenUV), cameraNear, cameraFar)
    const light = Fn(() => {
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
      const towardSide = at.sub(eye)
      // How far the ray runs to the far side of the cone, beyond which lies nothing of the beam, or to whatever opaque stands in its way before.
      const far = towardSide.length()
      const ray = towardSide.div(far)
      const blocked = far.mul(opaque.div(positionView.z))
      // Where the ray passes closest to the beam, between the pupil and the work, around which most of its light lies, along more of the ray the more the ray runs along the beam.
      const offset = eye.sub(from)
      const along = ray.dot(direction)
      const crossing = float(1).sub(along.mul(along)).max(1e-4)
      const nearest = direction.dot(offset).sub(along.mul(ray.dot(offset))).div(crossing).clamp(0, length)
      const closest = from.add(direction.mul(nearest)).sub(eye).dot(ray)
      const spread = mix(start, end, nearest.div(length)).mul(3).div(crossing.sqrt())
      const first = closest.sub(spread).max(0)
      const last = min(closest.add(spread), min(far, blocked)).max(first)
      const step = last.sub(first).div(samples)
      const gathered = float(0).toVar()
      Loop(samples, ({i}) => {
        const point = eye.add(ray.mul(first.add(step.mul(float(i).add(0.5)))))
        const depth = point.sub(from).dot(direction).clamp(0, length)
        const share = depth.div(length)
        const glow = mix(start, end, share)
        const miss = point.sub(from.add(direction.mul(depth)))
        // Motes of dust drift slowly through it, catching its light, and the light streams on from the eye to the work.
        const motes = mx_noise_float(point.mul(26).add(vec3(0, clock.mul(0.12), 0)).sub(direction.mul(clock.mul(0.3)))).max(0)
        const dust = motes.mul(motes).mul(haze.mul(6)).add(haze.mul(-0.35).add(1))
        const stream = share.mul(14).sub(clock.mul(6)).sin().mul(0.12).add(1)
        const fading = mix(float(meeting), float(1), share.smoothstep(1, 0.75))
        gathered.addAssign(exp(miss.dot(miss).div(glow.mul(glow)).negate()).mul(end.div(glow).pow(concentration)).mul(dust).mul(stream).mul(fading))
      })
      // Gathered across the beam where it meets the work, its glow adds up to its energy.
      return gathered.mul(step).div(end.mul(Math.sqrt(Math.PI)))
    })()
    material.colorNode = color.mul(light).mul(energy)
    material.opacityNode = float(1)
    // The vertex shader lays out the cone, so the source’s bounds say nothing.
    this.frustumCulled = false
    // After the spot it lights, whose dark it brightens.
    this.renderOrder = 1
    this.castShadow = false
    this.raycast = () => {}
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
