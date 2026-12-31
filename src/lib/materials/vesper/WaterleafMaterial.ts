import type {Node} from 'three/webgpu'

import {cameraPosition, cameraProjectionMatrix, color, float, hash, mix, modelPosition, modelWorldMatrix, normalGeometry, normalLocal, positionLocal, roughness, screenSize, texture, varying, vec2, vec3, vec4} from 'three/tsl'
import {MeshStandardNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import {corniceBands, defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'
import walls from '#src/rooms/vesper/walls.ts'

import {insideBy, slopeNormal, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {studioEnvironment} from '../studio.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {fieldBottom, fieldTop} from './field.ts'
import {size as limeSize} from './limeAndLeaf.ts'
import wallLayout from './wallLayout.ts'
import {height, pitch, radius, width} from './waterleaf.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>

/** the underside of the cornice */
const cornice = walls.west.height - corniceBands[0].drop - corniceBands[0].height / 2
/** the radius of the thinnest beads, and how many pixels wide any of them stays from afar */
const [beadRadius, beadPixels] = [0.007, 1.3]
/** The grain of the lime and its leaf, whose scales have nothing to do with the repeat of the fans. */
function grain(p: Point) {
  const map = pixelField('limeAndLeaf', {
    width: limeSize,
    height: limeSize,
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
  })
  const at = p.add(modelPosition.xz)
  const read = (scale: number) => texture(map, at.mul(scale)).sub(0.5)
  const wash = read(0.3127)
  const tooth = read(1.727)
  const pores = read(5.64)
  return {
    drift: wash.ba.mul(0.005).add(tooth.ab.mul(0.0016)).add(pores.ba.mul(0.00035)),
    tone: wash.b.mul(0.57).add(tooth.b.mul(0.57)).add(pores.b.mul(0.43)),
    fleck: tooth.a.add(pores.a.mul(0.81)),
    tilt: tooth.rg.add(pores.gr.mul(0.91)).add(wash.rg.mul(0.46)),
  }
}

/**
 * The Vesper’s walls: ranks of palm fans pressed into green stucco, their ribs water-gilded, with bosses of gold, red jasper and dark green glass, over a paneled dado and between braided rails.
 *
 * All its relief is in the normal, so pictures hang flat on it. The room’s gilt beads, which stand out of the walls, are of the same material and share its shader.
 */
export default class WaterleafMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Waterleaf',
      envMapIntensity: 0.53,
      envMap: studioEnvironment,
    })
    const {beading, boards, p, panel, side, span} = wallLayout()
    const {drift, fleck, tilt, tone} = grain(p)
    const press = pixelField('waterleaf', {
      width,
      height,
      blank: [128, 128, 128, 0],
      anisotropy: graphicsProfile.surfaceAnisotropy,
    })
    press.wrapS = MirroredRepeatWrapping
    const {cover, distance, inward, rule, width: edge} = panel(fieldBottom, fieldTop, 0.12)
    const point = p.add(drift).sub(vec2(radius, fieldBottom + 0.095))
    const uv = point.div(vec2(radius, 2 * pitch))
    const dx = uv.dFdx().mul(1.38)
    const dy = uv.dFdy().mul(1.38)
    const stamp = texture(press, uv).grad(dx, dy)
    // The mirrored half of a fan rises the other way along u. Averaged over a pixel, as the rib in its middle would glitter otherwise.
    const fold = uv.x.add(0.5).mod(2).sub(1).abs().mul(-2).add(1).div(vec2(dx.x, dy.x).length().max(1 / width)).clamp(-1, 1)
    const carving = stamp.rg.mul(255).sub(128).div(127).mul(vec2(fold, 1))
    const lime = mix(color(0x1C_50_3D), color(0x4F_88_6A), tone.mul(0.94).add(0.49))
    const green = lime.mul(stamp.b.mul(1.09).add(0.315))
    // Bosses of gold take turns with red jasper and dark green glass, whose color gathers under their rounded shoulders.
    const row = point.y.div(pitch).round()
    const column = uv.x.add(row).sub(1).mul(0.5)
    const hub = vec2(column.sub(column.round()).mul(radius * 2), point.y.sub(row.mul(pitch)))
    const seed = hash(column.round().add(128).mul(4096).add(row).add(modelPosition.x.mul(41)).add(modelPosition.z.mul(73)))
    const gem = insideBy(hub.length().sub(0.0215), span).mul(seed.step(0.47)).mul(visibleDetail(span, 0.087))
    const glow = hub.add(vec2(0, 0.012)).length().smoothstep(0.003, 0.022).oneMinus()
    const jewel = mix(color(0x0B_4D_51), color(0x92_38_18), seed.step(0.85)).mul(glow.mul(1.68).add(0.55).add(tone))
    // The rails round the field: a braid with a pearl in each of its eyes between two rounded rules.
    const across = p.y.sub((fieldTop + fieldBottom) / 2).abs().sub((fieldTop - fieldBottom) / 2 + 0.062)
    const phase = p.x.mul(Math.PI * 8)
    const twist = bandBy(across.abs().sub(phase.sin().abs().mul(0.021)), 0.0025, span)
    const pearl = vec2(phase.cos().mul(0.038), across).length()
    const braid = twist.max(insideBy(pearl.sub(0.0065), span)).mul(side.smoothstep(0.11, 0.122)).mul(visibleDetail(span, 0.066))
    const outer = rule(0.106, 0.007)
    const inner = rule(0.012, 0.008)
    const rules = inner.max(outer).max(rule(0.031, 0.0019)).max(braid)
    const bevel = distance.add(0.012).mul(inner).add(distance.add(0.106).mul(outer)).mul(-88)
    const molding = inward.mul(bevel.sub(distance.add(0.059).mul(69).sin().mul(0.193)))
    // The dado’s raised panels, their corners cut like those of the panels over the walnut trusses above.
    const board = vec2(boards(1.5), p.y.sub(0.568))
    const inset = vec2(0.685, 0.241).sub(board.abs())
    const shoulder = inset.x.min(inset.y).min(inset.x.add(inset.y).sub(0.062).mul(Math.SQRT1_2))
    const channel = bandBy(shoulder, 0.014, span)
    const key = bandBy(shoulder.sub(0.028), 0.0028, span).mul(0.74)
    const away = mix(vec2(0, 1), vec2(1, 0), inset.y.sub(inset.x).smoothstep(-0.067, 0.067))
    const cove = away.mul(board.sign()).mul(shoulder.mul(175).sin()).mul(channel).mul(-0.53)
    const dado = lime.mul(shoulder.smoothstep(0, 0.045).mul(0.13).add(0.42).sub(channel.mul(0.14)))
    const rail = insideBy(distance.add(0.12).negate(), edge)
    const base = mix(mix(dado, lime.mul(0.235), rail), mix(green, jewel, gem), cover).mul(distance.abs().smoothstep(0, 0.023).mul(0.3).add(0.7))
    const leaf = stamp.a.mul(gem.oneMinus()).mul(cover).mul(tone.mul(0.12).add(fleck.mul(0.227)).add(0.916)).add(rules).add(key)
    const slope: Point = mix(mix(cove, molding, rail), carving, cover).mul(visibleDetail(span, 0.18))
    const sheen = mix(float(0.428), stamp.b.mul(-0.107).add(0.538).sub(gem.mul(0.28)), cover)
    this.finish({
      base,
      leaf,
      sheen,
      slope,
    }, {
      beading,
      fleck,
      p,
      side,
      span,
      tilt,
      tone,
    })
  }

  /**
   * Keeps the beads from getting thinner than about a pixel by swelling them with their distance, and returns how much of its width a bead really has there.
   * Without antialiasing, as in the fast mode, thinner ones fall between the pixels and break into dashes.
   */
  private beads(beading: Float) {
    const distance = cameraPosition.sub(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz).length()
    const pixel = distance.mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y))
    const swell = pixel.mul(beadPixels / 2).sub(beadRadius).clamp(0, 0.03).mul(beading)
    this.positionNode = positionLocal.add(normalLocal.mul(swell))
    return varying(float(beadRadius).div(swell.add(beadRadius)))
  }

  /** Lays the leaf over the stucco, worn through in places, and shades both by the light that gets there. */
  private finish({base, leaf, sheen, slope}: {
    base: Node<'vec3'>
    leaf: Float
    sheen: Float
    slope: Point
  }, {beading, fleck, p, side, span, tilt, tone}: Record<'beading' | 'fleck' | 'side' | 'span' | 'tone', Float> & Record<'p' | 'tilt', Point>) {
    const thickness = this.beads(beading)
    const face = float(normalGeometry.z.greaterThan(0.99)).mul(beading.oneMinus())
    const foot = p.y.sub(defaultBaseboardHeight).min(float(cornice).sub(p.y))
    const shade = foot.min(side).smoothstep(0, 0.175).mul(0.35).add(0.65).max(beading)
    const patina = tone.mul(1.6).add(fleck.mul(0.52)).add(0.58).clamp()
    const wear = fleck.smoothstep(0.33, 0.53)
    const gold = mix(vec3(0.54, 0.24, 0.061), vec3(1, 0.795, 0.445), patina)
    const foil = leaf.clamp().mul(face).add(beading).mul(wear.mul(-0.49).add(1))
    const far = span.smoothstep(0.001, 0.013)
    // What a swollen bead adds to its width is as dark as the walnut it stands on.
    this.colorNode = mix(base, gold, foil.mul(foil.mul(0.64).add(0.36))).mul(shade).mul(fleck.mul(0.114).add(1)).mul(mix(float(0.12), float(1), thickness))
    this.metalnessNode = foil.mul(0.79)
    this.roughnessNode = mix(sheen, patina.mul(-0.115).add(0.427).add(far.mul(0.168)).sub(beading.mul(0.057)), foil).add(fleck.mul(0.097)).add(tone.mul(0.14)).clamp(0.26, 0.86)
    this.normalNode = slopeNormal(slope.mul(far.mul(-0.43).add(1)).add(tilt.mul(foil.mul(0.087).add(0.105))).mul(face))
    this.aoNode = daylight.dot(vec3(0.25, 0.6, 0.15)).smoothstep(0, 1.45).mul(0.69).add(0.31)
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
