import type {GalleryMetalFinish} from '#src/lib/materials/metals.ts'
import type {BufferGeometry} from 'three/webgpu'

import {degreesToRadians} from 'math'
import {QuadraticBezierCurve3, SphereGeometry, Vector3} from 'three/webgpu'

import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import {dropTriangles, mergeParts} from '#src/lib/geometry.ts'
import {clawdsColors, flowerSticker} from '#src/lib/materials/ClawdsWallpaperMaterial.ts'

import {turn} from './Rail.ts'

/** how many millimeters a unit of the drawing is, whose petals reach a bit short of 1 */
const scale = 80
/** how wide the outline and the white border round it are and half the width of the face’s strokes, a little bolder than on the paper, as they are read from farther away */
const [outline, border, stroke] = [0.036 * scale, 0.045 * scale, 0.024 * scale]
const heart = flowerSticker.heart * scale
/** how far the heart stands out in front of the petals’ middle at its rim and in the middle of its dome */
const [rim, crown] = [6, 12]
const enamel = {
  roughness: 0.28,
  metalness: 0,
  reflections: 0.5,
  lacquer: {
    amount: 0.3,
    roughness: 0.18,
  },
}
const finishes = {
  petals: {
    ...enamel,
    title: 'Terracotta enamel',
    color: clawdsColors.petals,
  },
  line: {
    ...enamel,
    title: 'Jet enamel',
    color: clawdsColors.line,
  },
  heart: {
    ...enamel,
    title: 'Opaline enamel',
    color: clawdsColors.heart,
  },
} satisfies Record<string, GalleryMetalFinish>
/** how far out the heart’s dome is at a distance from its middle */
const dome = (distance: number) => crown - (crown - rim) * (distance / heart) ** 2
/** The petals of the drawing as flattened fingers with so many sides, each grown by `margin` and lying at `depth`. */
const petals = (sides: number, margin: number, flatness: number, depth: number) => flowerSticker.petals.map(([[x, y], direction, tipRadius, baseRadius]) => {
  const angle = degreesToRadians(direction)
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
  // Its axis runs from where it passes closest to the heart to the middle of its round tip.
  const [tipX, tipY] = [x - dx * tipRadius, y - dy * tipRadius]
  const length = tipX * dx + tipY * dy
  const [base, tip] = [baseRadius * scale + margin, tipRadius * scale + margin]
  const round = Array.from({length: 7}, (_, i): [number, number] => {
    const turned = i / 6 * Math.PI / 2
    return [length * scale + Math.sin(turned) * tip, i === 6 ? 0 : Math.cos(turned) * tip]
  })
  return turn(sides, [[heart * 0.4, base], ...round]).rotateY(Math.PI / 2).scale(1, 1, flatness).rotateZ(angle).translate((tipX - dx * length) * scale, (tipY - dy * length) * scale, depth)
})
/** The front of petals that lie on others, which hide the rest of them. */
const front = (parts: Array<BufferGeometry>, depth: number) => parts.map(part => dropTriangles(part, (a, b, c) => Math.max(a.z, b.z, c.z) < depth + 1e-3))
/** The strokes of its smile, half sunk into the heart, with round ends. */
function smile() {
  const {eyes, mouth} = flowerSticker.dozing
  return [...eyes.flat(), ...mouth].flatMap(curve => {
    const [from, control, to] = curve.map(([x, y]) => new Vector3(x * scale, y * scale))
    const line = new QuadraticBezierCurve3(from, control, to)
    const points = line.getPoints(7)
    for (const point of points) {
      point.z = dome(Math.hypot(point.x, point.y))
    }
    const ends = [points[0], points.at(-1)!].map(({x, y, z}) => {
      const end = new SphereGeometry(stroke, 6, 4)
      return end.translate(x, y, z)
    })
    return [new PolylineTubeGeometry(points, stroke, 6), ...ends]
  })
}
let parts: ReadonlyArray<readonly [GalleryMetalFinish, BufferGeometry]> | undefined
/** The smiling daisy that Clawds, the paper on the walls, is printed with, modeled in enamel: its petals in front of their black outline and white border, which set it off from the paper, round a domed white heart. It faces +z round its heart, in millimeters, made once for every rail. */
export default function flower() {
  const button = Array.from({length: 6}, (_, i): [number, number] => {
    const distance = heart * (1 - i / 5)
    return [dome(distance), distance]
  })
  parts ??= [
    [finishes.petals, mergeParts(front(petals(12, 0, 0.6, 0), 0))],
    [finishes.line, mergeParts([...front(petals(8, outline, 0.32, -2), -2), ...smile()])],
    [finishes.heart, mergeParts([...petals(8, outline + border, 0.18, -4), turn(32, [[-2, heart], ...button])])],
  ]
  return parts
}
