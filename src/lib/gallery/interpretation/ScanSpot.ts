import type {Node, Texture, TextureNode} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {dFdx, dFdy, exp, float, Fn, Loop, max, mx_noise_float, mx_noise_vec3, smoothstep, texture, uniform, uniformArray, uv, vec3} from 'three/tsl'
import {Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector2, Vector4} from 'three/webgpu'
import {maskTexture} from 'wireframe-mask/three'

import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import feel from './feel.ts'
import {lightOf} from './light.ts'

/** how many spots the eye moved on from still glow after it, see {@link ScanSpot.trail} */
export const trailLength = 16
/** how brightly the wireframe’s lines show in the spots the eye moved on from, as a share of how they show in the one it looks at */
const trailLines = 0.5
/** how many seconds the ring that runs out of a spot as the eye comes to rest on it takes */
const focusTime = 0.35
/** how many seconds the ripple that runs out of a spot as the eye comes to rest on it takes to reach its edge, and to die away */
const ripple = {
  reach: 0.6,
  fade: 0.9,
}

/**
 * Where the curator’s eye looks on a work, shown dark with the work’s wireframe glowing in it, like on an old monitor: a disc fading out toward its edge, a faint ring round it, scanlines across it and, behind it, the spots the eye moved on from, fading away. The wireframe sways as if seen through water and ripples as the eye comes to rest on a spot.
 * A plane as large as the work’s image just in front of it, which its scale sizes, so every work’s spot shares one pipeline; nothing shows of it until it has a wireframe to show, see {@link show}.
 */
export default class ScanSpot extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  /** the spots the eye moved on from, each its middle’s x and y in meters from the work’s middle, its radius and how much of it still shows */
  readonly trail: Array<Vector4>
  readonly uniforms = {
    /** seconds, which the scanlines roll and the wireframe sways by */
    clock: uniform(0),
    /** the light of the wireframe and the ring */
    color: uniform(new Color(lightOf(feel.light).color)),
    /** how much of the spot’s radius its edge fades out over */
    feather: uniform(0.55),
    /** seconds since the eye came to rest on the spot, which a ring and a ripple run out from its middle over, or long ago while it darts on */
    landing: uniform(100),
    /** how brightly the wireframe’s lines glow */
    lines: uniform(1.6),
    /** the wireframe’s width and height in its pixels, by which it sways */
    pixels: uniform(new Vector2(1, 1)),
    /** how much of the spot shows, 0 until it has a wireframe to show */
    reveal: uniform(0),
    /** how brightly the ring round the spot glows */
    rim: uniform(0.35),
    /** how deep the scanlines are */
    scanlines: uniform(1),
    /** the work’s width and height in meters */
    size: uniform(new Vector2(1, 1)),
    /** where the eye looks: its middle’s x and y in meters from the work’s middle, its radius and how much of it shows */
    spot: uniform(new Vector4),
    /** how far the wireframe sways, in its pixels, see `feel.sway` */
    sway: uniform(3),
    /** about how many times a second the wireframe’s sway undulates, see `feel.swayRate` */
    swayRate: uniform(0.9),
  }
  /** what shows until a wireframe does, nothing lit */
  private readonly blank: Texture
  /** the wireframe it shows, its own, which it frees once it shows another or none */
  private mask: Texture | undefined
  private readonly maskNode: TextureNode

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.name = 'gaze-spot'
    // It lies over the work’s image, whose normal and motion stay as they are.
    material.mrtNode = new TransparentSpriteOutputsNode
    super(new PlaneGeometry(1, 1), material)
    this.name = 'gaze-spot'
    this.blank = maskTexture({
      data: Uint8Array.of(0),
      width: 1,
      height: 1,
    }, 'gaze-spot-blank')
    this.maskNode = texture(this.blank)
    this.trail = Array.from({length: trailLength}, () => new Vector4)
    const {clock, color, feather, landing, lines, pixels, reveal, rim, scanlines, size, spot, sway, swayRate} = this.uniforms
    // Named, or three would name the buffer after its node and every spot would build a shader of its own.
    const trail = uniformArray(this.trail, 'vec4').setName('gazeTrail') as unknown as {element: (at: Node<'int'>) => Node<'vec4'>}
    const local = uv().sub(0.5).mul(size).toVar('spotLocal')
    /** how much of a spot shows at the point, by its middle, radius and share; one of no size shows nothing */
    const disc = (where: Node<'vec4'>) => {
      const radius = where.z.max(1e-4)
      return smoothstep(radius, radius.mul(feather.clamp(0.01, 1).oneMinus()), local.distance(where.xy)).mul(where.w)
    }
    const current = disc(spot).toVar('spotCurrent')
    const behind = Fn(() => {
      const most = float(0).toVar()
      Loop(trailLength, ({i}) => {
        most.assign(max(most, disc(trail.element(i))))
      })
      return most
    })().toVar('spotBehind')
    // The wireframe sways slowly as if seen through water, wavering finer and quicker on top, all in its own pixels.
    const pixel = uv().mul(pixels).toVar('spotPixel')
    const time = clock.mul(swayRate)
    const swaying = mx_noise_vec3(vec3(pixel.mul(0.009), time)).xy.add(mx_noise_vec3(vec3(pixel.mul(0.03).add(19), time.mul(8 / 3))).xy.mul(0.27)).mul(sway)
    // As the eye comes to rest, a ripple runs out from the middle of the spot, its waves a sixth of the spot’s radius apart.
    const perMeter = pixels.x.div(size.x)
    const radius = spot.z.mul(perMeter)
    const toward = pixel.sub(spot.xy.mul(perMeter).add(pixels.mul(0.5)))
    const away = toward.length().max(1e-3)
    const front = away.sub(landing.mul(radius.div(ripple.reach))).div(radius.mul(0.08).max(1))
    const fading = landing.div(ripple.fade).clamp(0, 1).oneMinus().pow2()
    const rippling = toward.div(away).mul(front.mul(Math.PI).sin().mul(front.pow2().mul(-0.35).exp())).mul(fading.mul(sway.mul(5 / 6)))
    // The wireframe is sampled where it sways to as finely as it would show where it is, so it blurs nowhere the sway turns sharply.
    const wireframe = this.maskNode.sample(pixel.add(swaying).add(rippling).div(pixels)).grad(dFdx(uv()), dFdy(uv())).r
    // Its lines shimmer where the water gathers the light.
    const shimmer = mx_noise_float(vec3(pixel.mul(0.02).add(7), time.mul(4 / 3))).mul(sway.mul(0.35 / 6)).add(1)
    // Fine lines across the dark, rolling slowly upward, as on an old screen.
    const scan = uv().y.mul(size.y).mul(320).sub(clock.mul(2)).sin().mul(scanlines.mul(0.08)).add(1)
    const fromMiddle = local.distance(spot.xy)
    /** a thin ring round the spot’s middle, `reach` of its radius out */
    const circle = (reach: Node<'float'>) => exp(fromMiddle.sub(spot.z.mul(reach)).div(spot.z.mul(0.035).max(1e-4)).pow2().negate())
    // As the eye comes to rest, a ring runs out from the middle of the spot, as if it focused.
    const focusing = landing.div(focusTime).clamp(0, 1)
    const ring = circle(feather.mul(-0.5).add(1)).add(circle(focusing.mul(0.6).add(0.45)).mul(focusing.oneMinus().pow2().mul(1.6))).mul(rim).mul(spot.w)
    material.colorNode = color.mul(wireframe.mul(lines).mul(current.add(behind.mul(trailLines))).mul(scan).mul(shimmer).add(ring)).mul(reveal)
    material.opacityNode = max(current, behind).mul(reveal)
    this.castShadow = false
    this.raycast = () => {}
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
    this.blank.dispose()
    this.mask?.dispose()
  }

  /** Shows the wireframe `mask` from now on, or nothing lit without one, freeing the one it showed before. */
  show(mask?: WireframeMask) {
    this.mask?.dispose()
    this.mask = mask && maskTexture(mask, 'gaze-spot-wireframe')
    this.maskNode.value = this.mask ?? this.blank
    this.uniforms.pixels.value.set(mask?.width ?? 1, mask?.height ?? 1)
  }
}
