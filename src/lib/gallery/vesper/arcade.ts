import type {Pieces} from './joinery.ts'
import type {Size} from './plan.ts'
import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector3} from 'three/webgpu'

import TriangleSoup from '../TriangleSoup.ts'
import vesperCeiling from '../vesperCeiling.ts'
import {beam, circle, faces, fillet, finish, inlay, rectangle, shell, sides, sweep, underside} from './joinery.ts'
import {arcade} from './plan.ts'

const {half: [span, length], sill} = arcade
const rise = vesperCeiling.ridgeY - sill
export const divisions = 10
const chords = 4
const bays = 6
const steps = divisions * chords
const along = (i: number) => i * length * 2 / bays - length
const flare = 1.1
const deck = 5.98
const slope = (sill - deck) / flare
const trussZ = (i: number) => Math.max(0.225 - length, Math.min(length - 0.225, along(i)))
/** Concentric elliptic arcs: the glass, its hoops and the laminated frames have identical stations. */
const normal = (t: number) => {
  const n = new Vector3(-rise * Math.cos(t), -span * Math.sin(t), 0)
  return n.normalize()
}
const point = (t: number, inset: number, z: number) => {
  const p = new Vector3(span * Math.cos(t), sill + rise * Math.sin(t), z)
  return p.addScaledVector(normal(t), inset)
}
const angle = (i: number) => Math.PI * i / steps
const lift = (i: number) => 0.014 * (1 - (i / 3) ** 2)
/** A single elliptical vault spanning six bays, springing from pierced walnut brackets over a paneled splay. */
export default function winterGarden(size: Size) {
  const walls = rectangle(faces(size))
  const rim = rectangle(arcade.half)
  const parts: Pieces = {
    bridge: [],
    trim: [fillet(walls, 0.67, 0.87, underside - 0.015, 0.021), fillet(rim, -0.02, 0.19, sill - 0.115, 0.127)],
    gilt: [fillet(walls, 0.285, 0.043, underside - 0.027, 0.022), fillet(walls, 1.038, 0.055, underside - 0.03, 0.024), fillet(rim, 0.069, 0.055, sill - 0.124, 0.098)],
    bars: [],
    shoes: [],
    glass: [glazing()],
  }
  const broad = panel(2.97)
  const narrow = panel(1.22)
  const place = ({gilt, trim}: ReturnType<typeof panel>, z: number, turn: number) => {
    const start = Math.abs(turn) === Math.PI / 2 ? length : span
    const fit = (piece: BufferGeometry) => piece.clone().rotateZ(-Math.atan(slope)).translate(start + flare / 2, (sill + deck) / 2, z).rotateY(turn)
    parts.gilt.push(...gilt.map(fit))
    parts.trim.push(...trim.map(fit))
  }
  // Longitudinal purlins and the lighter hoops of each triplet stay out at the glazing behind the timber.
  for (let i = 1; i < divisions; i++) {
    const t = i * Math.PI / divisions
    const heavy = i === divisions / 2
    const p = (end: number) => point(t, heavy ? 0.061 : 0.035, end * (length - 0.03))
    parts.bars.push(beam(p(-1), p(1), heavy ? 0.115 : 0.044, heavy ? 0.096 : 0.056, normal(t)))
  }
  const hoop = arch(0, 0.039, 0.005, 0.072)
  for (let i = 1; i < bays * 3; i++) {
    if (i % 3) {
      parts.bars.push(hoop.clone().translate(0, 0, along(i / 3)))
    }
  }
  for (const side of sides) {
    const z = side * (length - 0.04)
    const sillBar = new BoxGeometry(span * 2 - 0.04, 0.105, 0.079)
    parts.bars.push(sillBar.translate(0, sill + 0.0525, side * (length - 0.045)))
    place(broad, 0, side * Math.PI / 2)
    const hub = new Vector3(0, sill, z)
    parts.bars.push(arch(z, 0.053, 0.006, 0.103), arch(z, 0.064, -0.026, 0.026, 2 / 3), arch(z, 0.064, -0.036, 0.036, 1 / 3))
    for (let i = 1; i < divisions; i++) {
      const t = i * Math.PI / divisions
      parts.bars.push(beam(hub.clone().lerp(point(t, 0, z), 0.08), point(t, 0.07, z), 0.045, 0.054, new Vector3(0, 0, 1)))
    }
    const sun = new CylinderGeometry(0.35, 0.35, 0.085, 32, 1, false, -Math.PI / 2, Math.PI)
    parts.gilt.push(sun.rotateX(-Math.PI / 2).translate(0, sill, side * (length - 0.065)))
  }
  // The trusses are all alike, so each piece is built once, in the middle of the room, and copied to every one of them.
  const knees = sides.map(knee)
  const principal = arch(0, 0.22, 0.054, 0.36, 1, 'beam')
  const strap = arch(0, 0.27, 0.335, 0.392, 1, 'applied')
  const highlight = arch(0, 0.066, 0.384, 0.404, 1, 'applied')
  for (let bay = 0; bay <= bays; bay++) {
    const z = trussZ(bay)
    parts.bridge.push(principal.clone().translate(0, 0, z))
    parts.trim.push(strap.clone().translate(0, 0, z))
    parts.gilt.push(highlight.clone().translate(0, 0, z))
    for (const {bridge, gilt, shoes} of knees) {
      parts.bridge.push(...bridge.map(piece => piece.clone().translate(0, 0, z)))
      parts.gilt.push(...gilt.map(piece => piece.clone().translate(0, 0, z)))
      parts.shoes.push(...shoes.map(piece => piece.clone().translate(0, 0, z)))
    }
  }
  // Stopped rails run across the soffit between the brackets, over the otherwise uninterrupted walk.
  for (let i = 0; i < bays; i++) {
    for (const side of sides) {
      const z = along(i + 0.5)
      place(narrow, z, side > 0 ? 0 : Math.PI)
      const x = side * 5.23
      const line = new BoxGeometry(0.048, 0.025, 2.85)
      parts.gilt.push(line.translate(x, underside - 0.019, z))
    }
  }
  const casting = shell(walls, [[1.14, underside], [1.14, 5.97], [1.15, deck]], flare)
  parts.gilt.push(fillet(rim, -1.118, 0.076, 5.946, 0.061))
  parts.trim.push(sweep(walls, [[1.06, underside + 0.003], [1.12, underside - 0.032], [1.176, underside + 0.01], [1.176, 5.94], [1.14, 5.99]]))
  const ceiling = finish(casting, parts)
  // The figure of the bent walnut follows the arch, with a different cut on each truss.
  const position = ceiling.bridge.getAttribute('position')
  const uv = ceiling.bridge.getAttribute('uv')
  const grain: Array<number> = []
  const vertex = new Vector3
  for (let i = 0; i < position.count; i++) {
    const {x, y, z} = vertex.fromBufferAttribute(position, i)
    const truss = Math.round(z * bays / (2 * length))
    const center = trussZ(truss + bays / 2)
    if (uv.getY(i) < 0) {
      grain.push(x, y + 0.64 * Math.abs(x) + z - center, 60 + truss + 10 * Math.sign(x))
    } else {
      grain.push(uv.getX(i), uv.getY(i) + z - center, 40 + truss)
    }
  }
  ceiling.bridge.setAttribute('woodGrain', new Float32BufferAttribute(grain, 3))
  return ceiling
}
function glazing() {
  const glass = new TriangleSoup
  // One continuous run of cast panes and two fans. Each fan has its own UV island beyond the field of the vault.
  for (let i = 0; i <= steps; i++) {
    const t = angle(i)
    const u = i / chords
    const a = glass.add(point(t, 0, -length), normal(t), [u, 0])
    const b = glass.add(point(t, 0, length), normal(t), [u, bays * 3])
    if (i) {
      glass.quad(a - 2, b - 2, b, a)
    }
  }
  for (const side of sides) {
    const n = new Vector3(0, 0, -side)
    const origin = new Vector3(0, sill, side * length)
    // A continuous sill edge without a T-junction where the fan meets the splayed plaster.
    // The thin glass skirt sits behind the continuous sill plate.
    const root = origin.clone().setY(sill + lift(0))
    const seat = (i: number) => glass.add(new Vector3(span * i / 3, sill + lift(i), origin.z), n, [i, 19.9 + lift(i)])
    for (let i = -2; i < 3; i++) {
      glass.triangle(seat(-3), seat(i), seat(i + 1))
    }
    for (let i = 0; i < steps; i++) {
      const at = (index: number, row: number) => {
        const p = origin.clone().lerp(point(angle(index), 0, origin.z), row / 3)
        p.y += lift(row)
        return glass.add(p, n, [index / chords, 20 + row])
      }
      const a = glass.add(root, n, [(i + 0.5) / chords, 20])
      glass.triangle(a, at(i, 1), at(i + 1, 1))
      for (let row = 1; row < 3; row++) {
        glass.quad(at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1))
      }
    }
  }
  return glass.toGeometry()
}
/** A curved beam; the narrower inner hoops in the lunettes follow scaled copies of the ellipse. */
function arch(z: number, width: number, outer: number, inner: number, scale = 1, kind: 'applied' | 'beam' | 'glazing' = 'glazing') {
  const ring = new TriangleSoup
  const origin = new Vector3(0, sill, z)
  const profile = [[outer, -1], [inner, -1], [inner, 1], [outer, 1]]
  // The back of the applied iron and gilding is entirely inside the timber or the cap.
  for (const [j, [d, side]] of profile.entries()) {
    if (j === 3 && kind === 'applied') {
      break
    }
    const [e, other] = profile[(j + 1) % profile.length]
    for (let i = 0; i <= steps; i++) {
      const t = angle(i)
      const n = d === e ? normal(t).multiplyScalar(d === inner ? 1 : -1) : new Vector3(0, 0, side)
      const vertex = (depth: number, edge: number) => {
        const p = point(t, 0, z).lerp(origin, 1 - scale).addScaledVector(normal(t), depth)
        p.z += edge * width / 2
        return ring.add(p, n, [t * span, depth])
      }
      const a = vertex(d, side)
      const b = vertex(e, other)
      if (i) {
        ring.quad(a - 2, b - 2, b, a)
      }
    }
  }
  // The cut ends of each principal meet the shoes. Close them for throws across the springing.
  if (kind === 'beam') {
    for (const side of sides) {
      const [a, b, c, d] = profile.map(([depth, edge]) => ring.add(new Vector3(side * (span - depth), sill, z + edge * width / 2), new Vector3(0, -1, 0), [side * span, depth]))
      ring.quad(a, b, c, d)
    }
  }
  return ring.toGeometry()
}
/** Pierced hammerbeam ends on one side, for a truss at z = 0: a scroll below the sloping plaster, a shoe at the root of each arc and three brass-lined eyes in the web. */
function knee(x: number) {
  const gilt: Array<BufferGeometry> = []
  const web = new Shape
  web.moveTo(4.78, underside)
  web.lineTo(4.78, 5.94)
  web.lineTo(3.2, sill - 0.01)
  web.lineTo(2.84, sill - 0.01)
  web.bezierCurveTo(2.8, 6.62, 3.07, 6.24, 3.6, 6.01)
  web.quadraticCurveTo(4.02, 5.8, 4.52, underside)
  web.closePath()
  for (const [cx, cy, r] of [[3.23, 6.55, 0.2], [3.66, 6.28, 0.125], [3.997, 6.088, 0.075]]) {
    const hole = new Path
    hole.absarc(cx, cy, r, 0, Math.PI * 2, false)
    web.holes.push(hole)
    // Flanged brass sleeves through the thickness, not disks across the holes.
    const sleeve = sweep(circle(r, 16, 0), [[-0.017, -0.105], [0.012, -0.126], [0.012, 0.126], [-0.017, 0.105]], true)
    gilt.push(sleeve.rotateX(Math.PI / 2).translate(x * cx, cy, 0))
  }
  const bracket = new ExtrudeGeometry(web, {
    curveSegments: 8,
    depth: 0.22,
    bevelEnabled: false,
  })
  // The cut ends are under the capitals; keep them on the same board as the rest of the bracket.
  const chart = bracket.getAttribute('uv')
  for (let i = 0; i < chart.count; i++) {
    chart.setY(i, -1)
  }
  const pad = (w: number, h: number, depth: number, cx: number, cy: number) => {
    const box = new BoxGeometry(w, h, depth)
    return box.translate(x * cx, cy, 0)
  }
  gilt.push(pad(0.541, 0.033, 0.45, 3.02, sill - 0.124), pad(0.373, 0.03, 0.48, 4.61, underside - 0.028))
  return {
    bridge: [bracket.translate(0, 0, -0.11).rotateY(x < 0 ? Math.PI : 0)],
    gilt,
    shoes: [pad(0.52, 0.14, 0.42, 3.02, sill - 0.065), pad(0.35, 0.092, 0.46, 4.61, underside + 0.02)],
  }
}
/** The splay is fitted out with shallow, clipped-corner panels, lying flat here. Two long ones return under the radial lights. */
function panel(halfLength: number) {
  const u = halfLength - 0.23
  const corners: Array<Size> = [[-0.55, u], [-0.55, -u], [-0.36, -u - 0.19], [0.36, -u - 0.19], [0.55, -u], [0.55, u], [0.36, u + 0.19], [-0.36, u + 0.19]]
  const surround = fillet(corners, 0, 0.094, -0.041, 0.048)
  const highlight = inlay(corners, 0.03, 0.029, -0.049, 0.024)
  const low = inlay(corners, 0.127, 0.027, -0.012, 0.017)
  const boss = new CylinderGeometry(0.19, 0.156, 0.054, 24)
  const bezel = inlay(circle(0.171, 20, 0), 0, 0.051, -0.052, 0.06, true)
  const button = new CylinderGeometry(0.071, 0.053, 0.028, 12)
  return {
    gilt: [highlight, low, bezel, button.translate(0, -0.059, 0)],
    trim: [surround, boss.translate(0, -0.021, 0)],
  }
}
