import {atan, cameraPosition, color, exp, float, mix, modelWorldMatrixInverse, mx_noise_float, normalLocal, positionLocal, positionWorld, refract, smoothstep, uniform, vec2, vec3, vec4} from 'three/tsl'
import {Color, Mesh, MeshPhysicalNodeMaterial, SphereGeometry} from 'three/webgpu'

import {coverage} from '#src/orbs/lib/fill.ts'

import feel, {gazePalette} from './feel.ts'
import {irisColorsOf, lightOf} from './light.ts'

/** how far the cornea reaches round the eyeball from the middle of its gaze, in radians: the limbus, where the iris ends */
const limbusAngle = 0.6
/** how far in front of the eyeball’s middle the iris lies, behind the cornea, in its radii */
const irisPlane = Math.cos(limbusAngle) - 0.03
/** how far the iris reaches from its middle, in the eyeball’s radii */
const irisRadius = Math.sqrt(1 - irisPlane ** 2)
/** the radius of the sphere the cornea bulges out on, in the eyeball’s radii, which meets the eyeball at the limbus */
const corneaRadius = 0.65
/** how far in front of the eyeball’s middle the middle of the cornea’s sphere lies, so it meets the eyeball at the limbus */
const corneaCenter = Math.cos(limbusAngle) - Math.sqrt(corneaRadius ** 2 - Math.sin(limbusAngle) ** 2)
/** the index of refraction of the cornea, which the iris shows through, bent as the eye turns */
const corneaIor = 1.376
/** the light new eyes start with, until a gaze tints them */
const startLight = lightOf(feel.light)
/** the iris’ colors new eyes start with, likewise */
const startIris = irisColorsOf(startLight.hue, feel.irisHue)
/** A unit sphere whose front, round +z, bulges out into a cornea, its normals following the bulge. */
function eyeballGeometry() {
  const geometry = new SphereGeometry(1, 64, 48)
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  for (let index = 0; index < position.count; index++) {
    const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)]
    if (z <= Math.cos(limbusAngle)) {
      continue
    }
    // Out along its direction from the eyeball’s middle onto the cornea’s sphere.
    const along = z * corneaCenter + Math.sqrt(z * z * corneaCenter * corneaCenter - corneaCenter * corneaCenter + corneaRadius * corneaRadius)
    position.setXYZ(index, x * along, y * along, z * along)
    normal.setXYZ(index, x * along / corneaRadius, y * along / corneaRadius, (z * along - corneaCenter) / corneaRadius)
  }
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * The curator’s eye, a wet eyeball floating free, gazing along its +z through a bulging cornea: a white veined from the raw back, where its optic nerve was torn off, toward an iris of fibers, green unless told otherwise, that glows from within and shows through the cornea bent as the eye turns, and a pupil that shines the curator’s gaze out as a beam of light.
 * A sphere of radius 1, which its scale sizes; lit by the room like anything else in it, it glows on in the dark.
 */
export default class CuratorEye extends Mesh<SphereGeometry, MeshPhysicalNodeMaterial> {
  readonly uniforms = {
    /** how bloodshot the white is, from 0 for none to 1 */
    bloodshot: uniform(0.5),
    /** how brightly the iris glows from within */
    irisGlow: uniform(1),
    /** the color of the iris round the pupil */
    irisInner: uniform(new Color(startIris.inner)),
    /** the color of the iris toward its edge */
    irisOuter: uniform(new Color(startIris.outer)),
    /** the light of the gaze, which the pupil shines and the eye glows with inside */
    light: uniform(new Color(startLight.color)),
    /** the dark ring round the iris */
    limbus: uniform(new Color(startIris.limbus)),
    /** how far the pupil is open, as a share of the iris’ radius */
    pupil: uniform(0.4),
    /** how brightly the pupil shines while it casts its beam */
    pupilGlow: uniform(1),
    /** how much of its beam the pupil casts, from 0 for none */
    power: uniform(0),
  }

  constructor() {
    const material = new MeshPhysicalNodeMaterial({
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    })
    material.name = 'curator-eye'
    super(eyeballGeometry(), material)
    this.name = 'curator-eye'
    const {bloodshot, irisGlow, irisInner, irisOuter, light, limbus, pupil, power, pupilGlow} = this.uniforms
    // Where on the eyeball, as a direction from its middle, and how far toward its gaze.
    const toward = positionLocal.normalize().toVar('eyeToward')
    const facing = toward.z
    // The view goes in through the cornea, which bends it toward the middle, and meets the iris on its plane behind.
    const incoming = modelWorldMatrixInverse.mul(vec4(positionWorld.sub(cameraPosition), 0)).xyz.normalize().toVar('eyeIncoming')
    const surface = normalLocal.normalize()
    const bent = refract(incoming, surface, 1 / corneaIor)
    const onIris = positionLocal.add(bent.mul(float(irisPlane).sub(positionLocal.z).div(bent.z.min(-0.05)))).toVar('eyeIrisPoint')
    const radial = onIris.xy.length().div(irisRadius).toVar('eyeIrisRadial')
    const angle = atan(onIris.y, onIris.x)
    const around = vec3(angle.cos(), angle.sin(), 0)
    // Coarse and fine fibers running out from the pupil, pitted by crypts, round a ragged ring halfway out.
    const fibers = mx_noise_float(around.mul(9).add(vec3(0, 0, radial.mul(1.6)))).mul(0.5).add(0.5)
    const fine = mx_noise_float(around.mul(26).add(vec3(0, 0, radial.mul(3.1).add(5)))).mul(0.5).add(0.5)
    const crypts = mx_noise_float(around.mul(3.5).add(vec3(1.7, 0.3, radial.mul(5).add(4.1)))).smoothstep(0.25, 0.65)
    const ragged = mx_noise_float(around.mul(6).add(vec3(3.3, 1.1, 0.5))).mul(0.05)
    const collarette = exp(radial.sub(ragged.add(0.48)).div(0.05).pow2().negate())
    const tone = mix(irisInner, irisOuter, radial.smoothstep(0.3, 0.95))
    const fibrous = tone.mul(fibers.mul(0.6).add(fine.mul(0.3)).add(0.3)).mul(crypts.mul(-0.4).add(1)).add(irisInner.mul(collarette.mul(0.5)))
    const iris = mix(fibrous, limbus, radial.smoothstep(0.82, 1)).toVar('eyeIris')
    // Through the cornea the iris shows, and beyond its edge, seen from aside, the dark inside of the eye.
    const cornea = smoothstep(Math.cos(limbusAngle) - 0.03, Math.cos(limbusAngle) + 0.04, facing)
    const irisShare = radial.lessThan(1).select(coverage(float(1).sub(radial)), radial.smoothstep(1.6, 1).mul(0.9)).mul(cornea).toVar('eyeIrisShare')
    const pupilShare = coverage(pupil.sub(radial)).mul(irisShare).toVar('eyePupilShare')
    // Vessels run from the raw back toward the iris, branching and thinning as they go, among a web of finer ones.
    // The vessels are where noise stretched out along the eyeball’s meridians crosses zero, so they wander toward the iris side by side, meeting at the back.
    const polar = facing.oneMinus().max(0)
    const azimuth = atan(toward.y, toward.x).add(mx_noise_float(toward.mul(2.7)).mul(0.35))
    const ring = vec2(azimuth.cos(), azimuth.sin())
    // Thick at the back, thinning out toward the iris.
    const thickness = smoothstep(0.25, 1.8, polar).mul(0.055).add(0.014)
    const vessels = (scale: number, stretch: number, seed: number) => float(1).sub(mx_noise_float(vec3(ring.mul(scale), polar.mul(stretch).add(seed))).abs().div(thickness)).max(0)
    const trunks = vessels(1.6, 0.9, 0).mul(smoothstep(0.1, 0.7, polar))
    const branches = vessels(3.4, 1.7, 7.3).mul(smoothstep(0.45, 1.25, polar))
    const web = float(1).sub(mx_noise_float(toward.mul(7.5)).abs().mul(22)).max(0).pow2().mul(smoothstep(0.4, 1.2, polar))
    const veins = trunks.add(branches.mul(0.7)).add(web.mul(bloodshot.mul(0.35))).mul(bloodshot.mul(0.75).add(0.25)).clamp(0, 1)
    const blush = smoothstep(0.55, -0.9, facing).mul(bloodshot.mul(0.5).add(0.2))
    const raw = smoothstep(-0.6, -1, facing).mul(bloodshot.mul(0.35).add(0.25))
    const sclera = mix(mix(mix(color(gazePalette.sclera), color(gazePalette.blush), blush), color(gazePalette.nerve), raw), color(gazePalette.vein), veins)
    material.colorNode = mix(mix(sclera, iris, irisShare), vec3(0.006), pupilShare)
    // The cornea is glassy, the white wet.
    material.roughnessNode = mix(float(0.3), float(0.03), cornea)
    // The iris glows from within, brightest round the pupil, which blazes with the beam it casts; the light scatters into the white round the iris and shines through the thin white at the outline, so the eye glows on even from behind.
    const irisLight = iris.mul(irisGlow).mul(radial.smoothstep(1, 0.35).mul(0.7).add(0.3)).mul(irisShare.sub(pupilShare))
    const beamLight = light.mul(pupilGlow).mul(power).mul(pupilShare).mul(radial.div(pupil.max(0.01)).oneMinus().max(0).sqrt().mul(0.7).add(0.3))
    const scatter = light.mul(power.mul(0.08).add(0.02)).mul(smoothstep(0, 0.95, facing)).mul(irisShare.oneMinus())
    const outline = float(1).sub(surface.dot(incoming).abs()).pow(3).mul(power.mul(0.45).add(0.12))
    material.emissiveNode = irisLight.add(beamLight).add(scatter).add(light.mul(outline)).add(sclera.mul(0.03))
    this.castShadow = false
    this.receiveShadow = false
    // What aims at the work it floats in front of aims through it.
    this.raycast = () => {}
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}

/** where the pupil lies in the eyeball, which its beam leaves from: how far in front of its middle, and how far its iris reaches, of which the pupil opens a share, both in its radii */
export const pupilPlace = {
  depth: irisPlane,
  reach: irisRadius,
}
