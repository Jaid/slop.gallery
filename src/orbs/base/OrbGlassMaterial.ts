import type {TransmittingEmission} from '#src/lib/rendering/Sightline.ts'
import type OrbContents from './OrbContents.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {cameraFar, cameraNear, cameraPosition, cameraProjectionMatrix, float, Fn, modelViewMatrix, modelWorldMatrixInverse, normalView, perspectiveDepthToViewZ, positionGeometry, positionView, positionViewDirection, refract, screenUV, select, vec2, vec3, vec4, viewportOpaqueMipTexture} from 'three/tsl'
import {Color, MeshPhysicalNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'
import SharedViewportDepthNode from '#src/lib/rendering/SharedViewportDepthNode.ts'

export type OrbGlassOptions = {
  /** the orb’s radius in meters, which its geometry has */
  radius: number
}

/** refractive index of the glass shell */
const glassIor = 1.5
/** reflectance of the glass seen head-on */
const reflectance = ((glassIor - 1) / (glassIor + 1)) ** 2
/** roughness of the polished glass */
const glassRoughness = 0.03
/** what the glass reflects where the screen-space reflections find nothing, like the room behind the camera, or where there are none */
const unseenRoom = vec3(0.035, 0.018, 0.016)
/** Beyond this distance in meters between the orb and what lies behind it, the view through it stops bending further, so the room stays recognizable in it. */
const maximumGap = 4
/** the screen coordinates of a point in view space */
function project(point: Node<'vec3'>) {
  const clip = cameraProjectionMatrix.mul(vec4(point, 1))
  return clip.xy.div(clip.w).mul(vec2(0.5, -0.5)).add(0.5).clamp(0, 1)
}

/**
 * A thin glass globe filled with its orb’s contents, which paint what shows in it by marching the view through them.
 *
 * The contents bend the view like water in a snow globe, so the room behind the orb shows through wherever they are thin, upside down and squeezed into the ball, the surest sign of glass. The glass reflects the lamps, which the lighting adds, and the room around the orb, which the screen-space reflections add, weighted by the glass’s Fresnel reflectance.
 *
 * Everything seen through the glass arrives as emission, so the orb itself is opaque: it writes depth, normals and motion like any solid, which the ambient occlusion and the temporal antialiasing need. It is drawn among the transparent objects only so that the room is already in the frame when it does.
 */
export default class OrbGlassMaterial extends MeshPhysicalNodeMaterial implements TransmittingEmission {
  readonly emissionIsTransmission = true
  /** the radius of the ball it is made for, in meters */
  readonly radius: number

  constructor({radius}: OrbGlassOptions, contents: OrbContents) {
    super({
      // A black body leaves only the reflections; everything inside comes in as emission.
      color: hsl.integer(0, 0, 0),
      metalness: 0,
      roughness: glassRoughness,
      ior: glassIor,
      specularIntensity: 1,
      transparent: true,
      opacity: 1,
    })
    this.name = `orb-${contents.name}`
    this.radius = radius
    const fillTint = new Color(contents.tint)
    const fresnel = Fn(() => {
      const cosine = normalView.dot(positionViewDirection).abs().clamp()
      return float(reflectance).add(float(1 - reflectance).mul(cosine.oneMinus().pow(5)))
    })
    // The screen-space reflections weigh what they add by this instead of the metalness, which would turn the black glass into a black mirror.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(fresnel(), glassRoughness)})
    this.emissiveNode = Fn(() => {
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.div(radius).toVar('orbEye')
      const origin = positionGeometry.normalize().toVar('orbOrigin')
      const ray = contents.ray(eye, origin)
      const {direction, length} = ray
      const fill = contents.fill(ray)
      const transmittance = fill.transmittance.toVar('orbFillTransmittance')
      // The ray leaves the contents bent once more, and keeps drifting until it meets whatever stands behind the orb.
      const exit = origin.add(direction.mul(length))
      const outgoing = refract(direction, exit.negate(), contents.ior)
      const exitView = modelViewMatrix.mul(vec4(exit.mul(radius), 1)).xyz
      const outgoingView = modelViewMatrix.mul(vec4(outgoing, 0)).xyz.normalize()
      const depth = new SharedViewportDepthNode(screenUV)
      const backdropViewZ = perspectiveDepthToViewZ(depth, cameraNear, cameraFar)
      const gap = positionView.z.sub(backdropViewZ).clamp(radius * 2, maximumGap)
      // Light scattered by the contents blurs the view behind them.
      const blur = transmittance.oneMinus().mul(3).add(0.6)
      // Only what stands in front of the whole orb can’t be seen through it; its own holder, which reaches up round it nearer than the glass at its top, can. What lies in front is replaced by what lies straight behind the glass.
      const target = project(exitView.add(outgoingView.mul(gap))).toVar('orbBackdropUV')
      const nearestViewZ = modelViewMatrix.mul(vec4(0, 0, 0, 1)).z.add(modelViewMatrix.mul(vec4(radius, 0, 0, 0)).xyz.length())
      const inFront = perspectiveDepthToViewZ(depth.sample(target), cameraNear, cameraFar).greaterThan(nearestViewZ)
      const backdrop = (viewportOpaqueMipTexture(select(inFront, screenUV, target), blur) as Node<'vec4'>).rgb
      // The contents scatter the brightest of it, like a lamp right behind the orb, into the glow around it, so the room seen through the orb never outshines what floats in it.
      const behind = backdrop.div(backdrop.r.max(backdrop.g).max(backdrop.b).mul(0.6).add(1))
      const reflectivity = fresnel().toVar('orbFresnel')
      // The screen-space reflections add the room where their rays find it; the unseen room stays underneath for the rays that leave the screen or turn toward the camera.
      return fill.radiance.add(behind.mul(vec3(fillTint.r, fillTint.g, fillTint.b)).mul(transmittance)).mul(reflectivity.oneMinus()).add(unseenRoom.mul(reflectivity))
    })()
  }
}
