import type {Wall} from '../../placement/wallGeometry.ts'
import type {Node} from 'three/webgpu'

import {float, hash, mix, normalWorldGeometry, positionLocal, select, texture, vec2, vec3} from 'three/tsl'

import {insideBy, riseNormal, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import projection from './projection.ts'
import {quarrySize} from './quarry.ts'

export type Float = Node<'float'>
export type Point = Node<'vec2'>
export type Masonry = ReturnType<typeof masonry>

type Dressing = {
  /** mean albedo when looking almost parallel to the paving */
  average: Node<'vec3'>
  /** width of a dressed arris, in meters */
  bevel: Float
  body: Node<'vec3'>
  /** distance to the joint center, in meters */
  edge: Float
  /** half a joint, in meters */
  joint: Float
  /** depth of chipped-out flakes */
  loss: Float
  mortar: Node<'vec3'>
  random: ReturnType<typeof rolls>
  /** the face’s relief about its own plane, in meters */
  relief: Float
  roughness: Float
  /** face slope in the masonry plane, meters per meter */
  slope: Point
  /** matching freestone for narrow architectural details */
  trim: Node<'vec3'>
}

const gradient = (h: Float) => vec2(h.dFdx(), h.dFdy())

/** Leave stream 11 to the puddles. Keep the integer arithmetic in uint: even adjoining blocks must still have distinct seeds. */
export function rolls(cell: Point, part: Float = float(0)) {
  const key = cell.x.add(2048).toUint().add(cell.y.add(2048).toUint().mul(4096)).mul(4).add(part.toUint()).toVar()
  return (stream: number) => hash(key.add(16_777_259 * stream))
}

/** The unbroken sheet the mason works on. Take the pixel footprint before warping the courses or turning into an individual stone. */
export function masonry(walls: ReadonlyArray<Wall>) {
  const sheet = projection(walls)
  const {p, wallFace} = sheet
  const width = p.fwidth()
  const pixel = width.x.max(width.y).max(0.00001).toVar()
  const map = pixelField('quarry', {
    blank: [128, 128, 128, 128],
    height: quarrySize,
    width: quarrySize,
  })
  // Offset a lookup per stone without the jump between offsets biasing mip selection.
  const noise = (at: Point, shift?: Point) => {
    const sample = shift ? texture(map, at.add(shift)).grad(at.dFdx(), at.dFdy()) : texture(map, at)
    return sample.mul(2).sub(1).toVar()
  }
  // Differentiate the filtered split over a texel or a pixel, centered at this fragment. Screen-space dFdx would give both pixels in every pair the same normal, which sparkles when walking past a wall.
  const splitSlope = (at: Point, frequency: Point, weights: Node<'vec3'>) => {
    const dx = p.dFdx().mul(frequency)
    const dy = p.dFdy().mul(frequency)
    const step = frequency.mul(pixel).max(1 / quarrySize)
    const u = vec2(step.x, 0)
    const v = vec2(0, step.y)
    const tap = (offset: Point) => texture(map, at.add(offset)).grad(dx, dy).rgb.dot(weights)
    // The ×2 for signed values cancels the 2 in a central difference.
    return vec2(tap(u).sub(tap(u.negate())), tap(v).sub(tap(v.negate()))).mul(frequency).div(step)
  }
  const stain = noise(p.div(13.71))
  const rock = noise(p.div(2.89).add(stain.rg.mul(0.028)))
  const atCut = p.div(0.592).add(rock.rg.mul(0.026))
  const cut = noise(atCut)
  const cutSlope = splitSlope(atCut, vec2(1 / 0.592), vec3(0, 0.00148, 0.00102))
  const sand = noise(p.div(0.147).add(rock.gr.mul(0.13)))
  // Slow settlement, then the mason’s lack of a straight edge, shared by both sides of each joint.
  const warp = rock.rg.mul(0.014).add(cut.rg.mul(0.0037)).add(sand.rg.mul(0.0007)).toVar()
  const drip = noise(p.mul(vec2(0.48, 0.13)).add(rock.rg.mul(0.018)))
  const foot = positionLocal.y.add(stain.r.mul(0.35)).add(rock.g.mul(0.24)).add(cut.g.mul(0.058))
  const rise = foot.smoothstep(0.25, 0.79).oneMinus()
  const stainRun = drip.g.add(stain.r.mul(0.65)).add(rock.g.mul(0.32)).smoothstep(0.23, 0.9)
  const damp = stainRun.mul(0.71).max(rise).mul(wallFace).toVar()
  const smoke = normalWorldGeometry.y.negate().smoothstep(0.21, 1).mul(stain.g.mul(0.21).add(0.3))
  return {
    ...sheet,
    pixel,
    noise,
    splitSlope,
    cutSlope,
    stain,
    rock,
    cut,
    sand,
    warp,
    damp,
    smoke,
  }
}

/** A crumbling arris and a variable bed of gritty mortar, then the stains that run over the whole work. Heights underfoot are relative to the original flag seats, for the standing water. */
export function bed(sheet: Masonry, {edge: distance, joint: width, bevel, loss, body, trim, mortar, relief, roughness, random, average, slope}: Dressing) {
  const {p, floor, pixel, stain, rock, cut, sand, damp, smoke, noise, dressed, length, cutSlope, seat} = sheet
  // Lay the trim in long lengths of freestone rather than slicing off narrow strips of the field or pavement.
  const header = length.add(rock.r.mul(0.005)).div(0.87)
  const across = float(0.5).sub(header.fract().sub(0.5).abs()).mul(0.87)
  // No stone runs on past the springing of a vault, whose courses are its own.
  const edge = select(dressed, across, distance.min(seat)).toVar()
  const joint = select(dressed, float(0.003), width)
  const dust = noise(p.div(0.094).add(cut.rg.mul(0.076))).a
  const worn = cut.r.mul(0.3).add(rock.g.mul(0.58)).add(sand.g.mul(0.04)).toVar()
  const bites = cut.r.negate().add(cut.b.mul(0.29)).add(rock.b.mul(0.56)).smoothstep(0.27, 1)
  const broken = bites.mul(select(dressed, float(0.009), loss)).add(sand.r.mul(0.0012))
  const gap = joint.mul(worn.mul(0.89).add(1)).add(broken.mul(0.51)).max(0.0015).toVar()
  const d = edge.sub(gap).toVar()
  const band = pixel.max(0.002)
  const grout = insideBy(d, band).sub(insideBy(edge.add(gap), band)).mul(visibleDetail(pixel, 0.15)).toVar()
  const widthAt = select(dressed, float(0.014), bevel).add(broken).mul(rock.r.mul(0.33).add(1)).max(0.008)
  const t = d.add(0.001).div(widthAt).toVar()
  const shoulder = t.clamp(0, 1).toVar()
  const detail = visibleDetail(pixel, 0.034)
  // Mortar comes almost flush in patches, falls away into shadow elsewhere. The worn lip is a fresh, lighter cut.
  const filled = worn.add(stain.g.mul(0.51)).smoothstep(-0.42, 0.37)
  const recess = mix(float(0.48), float(0.94), filled)
  const sandColor = mortar.mul(sand.a.mul(0.33).add(sand.g.mul(0.27)).add(cut.g.mul(0.2)).add(1)).mul(recess)
  const lip = shoulder.oneMinus().mul(detail)
  const dressedStone = trim.mul(rock.g.mul(0.21).add(cut.g.mul(0.15)).add(sand.r.mul(0.19)).add(hash(header.floor().add(1048)).mul(0.32)).add(0.84))
  const face = select(dressed, dressedStone, body).mul(lip.mul(cut.r.mul(0.24).add(0.06)).add(1))
  const stone = mix(face, sandColor, grout).mul(dust.mul(0.27).add(sand.a.mul(0.13)).add(1))
  const grime = edge.smoothstep(0, 0.065).oneMinus().mul(visibleDetail(pixel, 0.13)).mul(filled.mul(-0.27).add(select(floor, float(0.5), float(0.38))))
  const dirt = damp.mul(0.32).add(smoke).add(grime)
  // At grazing angles even the color jump from one block to the next becomes subpixel.
  const blocks = visibleDetail(pixel, 0.24)
  const surface = mix(average, stone, blocks).mul(vec3(1.05, 0.99, 1.03).mul(dirt).oneMinus().max(0.23)).mul(stain.g.mul(0.15).add(1))
  // A short broken chamfer, not a dome over the whole block. Ease it away before a pixel can cross both of its edges.
  const faceHeight = select(dressed, rock.r.mul(0.002).add(cut.g.mul(0.001)), relief.add(select(floor, float(0.0035), random(0).mul(0.0027))))
  const bottom = mix(float(-0.0075), float(-0.0023), filled).add(cut.g.mul(0.0011))
  const grit = sand.g.mul(0.00013).add(dust.mul(0.000048)).mul(visibleDetail(pixel, 0.004))
  const blend = shoulder.smoothstep(0, 1)
  const height = mix(bottom, faceHeight, blend).add(grit).mul(detail)
  // Use the slope of the chamfer at this point, not the height jump to a neighboring pixel. A quad straddling a joint can sample another stone, particularly along a receding floor.
  const resolved = edge.smoothstep(pixel.mul(0.57), pixel.mul(1.63))
  const fall = shoulder.mul(shoulder.oneMinus()).mul(6).mul(faceHeight.sub(bottom)).mul(select(floor, float(0.47), float(0.83)))
  const faceSlope = select(dressed, cutSlope.mul(0.49), slope)
  const planeSlope = mix(cutSlope.mul(0.63), faceSlope, blend).add(sand.ga.mul(0.077).mul(visibleDetail(pixel, 0.007)))
  const rise = vec2(planeSlope.dot(p.dFdx()), planeSlope.dot(p.dFdy())).add(gradient(edge).mul(fall.div(widthAt)).mul(resolved))
  const normal = riseNormal(rise.mul(detail))
  return {
    color: surface,
    roughness: mix(select(dressed, float(0.81), mix(float(0.68), roughness, blocks)).sub(damp.mul(0.18)), float(0.96), grout).clamp(0.37, 1),
    height,
    normal,
    floor,
    random,
  }
}
