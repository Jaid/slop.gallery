import type {ColorRepresentation, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {Break, float, frameId, If, interleavedGradientNoise, Loop, refract, screenCoordinate, select, vec3} from 'three/tsl'

/** A ray through an orb’s contents, in their own frame and in radii of the ball they fill, so they are the unit ball whichever size that is. */
export type OrbRay = {
  /** the ray’s direction through the contents, bent where it entered */
  direction: Node<'vec3'>
  /** the camera */
  eye: Node<'vec3'>
  /** 0–1, per pixel and frame, for offsetting samples so that the temporal antialiasing averages their banding away */
  jitter: Node<'float'>
  /** how far the ray runs through the contents to the far side of their ball */
  length: Node<'float'>
  /** where the ray enters the contents, on the unit sphere */
  origin: Node<'vec3'>
}

/** What the contents hold at a point of the ray. */
export type FillSample = {
  /** how much of the ray the liquid itself swallows per radius, adding no light of its own, like ink */
  absorption?: Node<'float'>
  /** the light the smoke or mist in it scatters toward the eye where it is dense, already lit */
  color: Node<'vec3'>
  /** how much of the ray the smoke or mist swallows per radius, scattering the light of `color` instead */
  density: Node<'float'>
  /** light the contents send out per radius however dense they are, like a glowing spirit passing through the smoke */
  emission?: Node<'vec3'>
}

/** A thin thing in the contents that the ray crosses at one depth, like a bat’s wing or a ghost: it covers what lies behind it and may glow. */
export type FillLayer = {
  /** its color where it covers the ray, already lit */
  color: Node<'vec3'>
  /** 0–1, how much of the ray it covers */
  coverage: Node<'float'>
  /** how far along the ray it lies, in radii */
  depth: Node<'float'>
  /** light it sends out without covering anything, like a halo */
  glow?: Node<'vec3'>
}

/** What the ray brings out of the contents. */
export type OrbFill = {
  /** the light it gathered on the way */
  radiance: Node<'vec3'>
  /** 0–1, the share of the view behind the contents that makes it through */
  transmittance: Node<'float'>
}

/**
 * What an orb holds: a liquid with a scene in it, or nothing but crystal, which whatever shows it paints by marching the view through it, like the glass of the orb’s ball (`OrbGlassMaterial`) and the portal of the orb’s fusion (`PortalCore`).
 * In their own frame, the contents are the unit ball, y up and z toward their front, whichever size they show at. Building them must cost nothing, as every orb’s load with the game: whatever takes work out waits until {@link fill} is first asked.
 */
export default abstract class OrbContents {
  /** refractive index of the liquid, which decides how strongly the view bends as it enters and leaves it */
  readonly ior: number = 1.33
  /** what the materials showing the contents are named after, like `ghosts` in `orb-ghosts` */
  abstract readonly name: string
  /** the color the liquid gives whatever is seen through it */
  readonly tint: ColorRepresentation = hsl.integer(0, 0, 100)

  /** What the ray brings out of the contents. It runs inside a shader function, so it may loop. */
  abstract fill(ray: OrbRay): OrbFill

  /**
   * Marches the ray through the contents front to back in `steps` even steps: each sample covers what lies behind it by its density and adds its light as far as what lies in front of it lets through.
   * `layers` are crossed at their own depths between the samples. The march stops once nothing behind can show anymore.
   */
  protected march(ray: OrbRay, steps: number, sample: (point: Node<'vec3'>, depth: Node<'float'>) => FillSample, layers: Array<FillLayer> = []): OrbFill {
    const step = ray.length.div(steps).toVar('orbStep')
    const fixed = layers.map(layer => ({
      color: layer.color.toVar(),
      coverage: layer.coverage.clamp().toVar(),
      depth: layer.depth.toVar(),
      glow: layer.glow?.toVar(),
    }))
    const radiance = vec3(0).toVar('orbRadiance')
    const transmittance = float(1).toVar('orbTransmittance')
    Loop({
      start: 0,
      end: steps,
      type: 'int',
    }, ({i}) => {
      const near = float(i).mul(step)
      const far = near.add(step)
      for (const layer of fixed) {
        const crossed = select(layer.depth.greaterThanEqual(near).and(layer.depth.lessThan(far)), float(1), float(0))
        const covered = layer.coverage.mul(crossed)
        const light = layer.glow ? layer.color.mul(covered).add(layer.glow.mul(crossed)) : layer.color.mul(covered)
        radiance.addAssign(light.mul(transmittance))
        transmittance.mulAssign(covered.oneMinus())
      }
      const depth = float(i).add(ray.jitter).mul(step)
      const {absorption, color, density, emission} = sample(ray.origin.add(ray.direction.mul(depth)), depth)
      const scattering = density.max(0)
      const extinction = absorption ? scattering.add(absorption.max(0)).max(1e-4) : scattering.max(1e-4)
      const absorbed = extinction.mul(step).negate().exp().oneMinus()
      const scattered = absorption ? color.mul(absorbed.mul(scattering).div(extinction)) : color.mul(absorbed)
      const light = emission ? scattered.add(emission.mul(step)) : scattered
      radiance.addAssign(light.mul(transmittance))
      transmittance.mulAssign(absorbed.oneMinus())
      If(transmittance.lessThan(0.003), () => {
        Break()
      })
    })
    return {
      radiance,
      transmittance,
    }
  }

  /** The ray of the view from `eye` into the contents where it meets them at `origin` on the unit sphere, both in their own frame and in radii: the liquid bends it as it enters. */
  ray(eye: Node<'vec3'>, origin: Node<'vec3'>): OrbRay {
    const direction = refract(origin.sub(eye).normalize(), origin, 1 / this.ior).normalize().toVar('orbDirection')
    return {
      eye,
      origin,
      direction,
      length: origin.dot(direction).mul(-2).max(0).toVar('orbLength'),
      // Golden-ratio steps from frame to frame spread the offsets evenly over the antialiasing’s history.
      jitter: interleavedGradientNoise(screenCoordinate).add(float(frameId).mod(64).mul(0.618034)).fract().toVar('orbJitter'),
    }
  }
}
