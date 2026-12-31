import type {Section} from './section.ts'
import type {Float} from './WallFinish.ts'
import type {MetalGraph} from 'metal-materials'

import {metalGraph} from 'metal-materials'
import {color, float, mix, normalGeometry, positionLocal, select, vec2} from 'three/tsl'

import {baseboardCapFront, openingCasingFronts, openingPlinth, wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import lowerGallery from '#src/lib/gallery/lowerGallery.ts'
import moonfallWallLeds from '#src/lib/gallery/moonfall/fixtures.ts'
import {moonfallTheme} from '#src/lib/gallery/moonfall/palette.ts'
import {inside} from '#src/lib/materials/filters.ts'
import {createMetal, metalFinishes} from '#src/lib/materials/metals.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'

import {plateDepth} from './fittingGeometry.ts'
import section from './section.ts'
import selenograph from './selenograph.ts'

// The same casting under the light tubes, around the doors and at the head and foot of the wall.
const blackened = {
  ...metalFinishes.gunmetal,
  title: 'Moonfall • blackened gunmetal',
  color: moonfallTheme.wall,
  metalness: 0.77,
  roughness: 0.51,
  reflections: 0.58,
  patina: {
    ...metalFinishes.gunmetal.patina,
    color: moonfallTheme.trim,
    opacity: 0.34,
    softness: 0.2,
    roughness: 0.58,
  },
}
/** Inlaid rather than raised metal, so a long, bright thread seen edge-on across the crater fades instead of breaking into dashes in Fast. */
function satinGraph(): MetalGraph {
  const {accent} = selenograph
  const {bands} = section
  const shared = metalGraph()
  const p = positionLocal
  function fillets(at: Float, cuts: Section['bands']['base']) {
    const width = at.fwidth()
    return cuts.reduce<Float>((stripe, [center, breadth]) => stripe.max(bandBy(at.sub(center), breadth / 2, width)), float(0))
  }
  // The doorways are the same size, both centered. Only their casings and plinths have a face this far forward in wall coordinates. The lamps are in room coordinates.
  const {width, height} = lowerGallery.tunnel
  const fromDoor = p.x.abs().sub(width / 2).max(p.y.sub(height))
  const front = (depth: number) => p.z.sub(depth).abs().lessThan(0.0001).and(normalGeometry.z.greaterThan(0.99))
  const jamb = select(front(openingCasingFronts.classic), fillets(fromDoor, bands.jamb), float(0))
  const plinth = bandBy(p.y.sub(0.35), 0.008, p.y.fwidth())
  const base = select(p.z.lessThanEqual(baseboardCapFront), fillets(p.y, bands.base), float(0))
  const head = fillets(p.y, bands.crown)
  const rim = select(p.y.lessThan(openingPlinth.height), base, head).mul(normalGeometry.y.abs().smoothstep(0.38, 0.8).oneMinus())
  // Inlaid rules run alongside the glass. On all four backs the local position is room-relative. Stop the rules on the clipped corners.
  const lamp = moonfallWallLeds[0].position
  const across = p.x.abs().min(p.z.abs()).sub(Math.abs(lamp[2])).abs()
  const inset = p.y.sub(lamp[1]).abs().add(across).sub(1.34)
  const back = p.x.abs().max(p.z.abs()).sub(lowerGallery.moonfall.size[0] / 2 - wallFace).add(plateDepth)
  const rails = fillets(across, bands.lamp).mul(inside(inset))
  const fitting = select(back.abs().lessThan(0.0001), rails, float(0))
  const stripe = select(front(openingPlinth.front), plinth, rim.max(jamb).max(fitting)).mul(0.76).toVar()
  const tint = typeof accent.color === 'number' ? color(accent.color) : color(...accent.color)
  return {
    ...shared,
    reflectance: mix(shared.reflectance, tint, stripe),
    roughness: mix(shared.roughness, float(Math.max(0.36, accent.roughness)), stripe),
    // Keep broad studio reflections, but don’t ray march across the screen for reflections off millimeter-wide edges.
    metalrough: vec2(0, shared.roughness),
  }
}
let graph: MetalGraph | undefined
let casting: ReturnType<typeof createMetal> | undefined
let bright: typeof casting
const options = () => ({
  graph: graph ??= satinGraph(),
  indoors: true,
})
/** Moonfall’s walls as an orrery of brass and pearl let into dark stone. Both metals are borrowed for the page’s lifetime, like `indoorMetal`, share one graph and pipeline and are only made once Moonfall mounts. */
const orrery = {
  ...selenograph,
  section,
  get inlay() {
    return bright ??= createMetal(selenograph.accent, options())
  },
  get trim() {
    return casting ??= createMetal(blackened, options())
  },
}
export default orrery
