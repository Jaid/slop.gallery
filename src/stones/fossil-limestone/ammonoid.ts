import type {Node} from 'three/webgpu'

import {atan, float, Fn, If, max, vec2, vec3} from 'three/tsl'

import {insideBy} from '#src/lib/materials/filters.ts'

const turn = Math.PI * 2

/** Body, calcite wall and septa of a solid ammonoid, in units of its radius. Slice along its axis for the spiral, across it for little chambered ovals. */
export const ammonoid = Fn(([p, pixel, chambers]: [Node<'vec3'>, Node<'float'>, Node<'float'>]) => {
  const result = vec3(0).toVar()
  // The coiled tube and aperture, including pixel filtering, fit inside this sphere.
  If(p.dot(p).lessThan(1), () => {
    const angle = atan(p.y, p.x.add(1e-7)).div(turn).fract().toVar()
    const radius = p.xy.length().toVar()
    const outer = angle.exp2().mul(0.31).toVar()
    let body: Node<'float'> = float(0)
    let wall: Node<'float'> = float(0)
    let septa: Node<'float'> = float(0)
    for (let coil = 0; coil < 3; coil++) {
      const spiral = outer.div(2 ** coil).toVar()
      const ribs = angle.mul(turn * 26).cos().mul(0.018).add(1)
      const width = spiral.mul(0.34).mul(ribs)
      const radial = radius.sub(spiral).div(width).toVar()
      const section = vec2(radial, p.z.div(width.mul(1.65))).length().toVar()
      const cut = insideBy(section.sub(1).mul(width), pixel)
      const interior = insideBy(section.sub(0.87).mul(width), pixel)
      // Septa curve as they cross the tube. They stop at the last, undivided body chamber.
      const phase = angle.mul(chambers).add(radial.clamp(-1, 1).pow2().mul(0.37))
      const partition = insideBy(phase.add(0.5).fract().sub(0.5).abs().sub(0.061).mul(radius.mul(turn).div(chambers)), pixel)
      const bodyChamber = coil === 0 ? angle.smoothstep(0.71, 0.75).oneMinus() : float(1)
      body = max(body, cut)
      wall = max(wall, cut.sub(interior))
      septa = max(septa, partition.mul(interior).mul(bodyChamber))
    }
    // Round off the end of the body chamber beyond the cut of atan, continuing the shell around the lip.
    const aperture = p.sub(vec3(0.62, 0, 0)).mul(vec3(1, 1.28, 0.71)).length()
    const lip = insideBy(aperture.sub(0.21), pixel)
    const lipInterior = insideBy(aperture.sub(0.185), pixel)
    result.assign(vec3(max(body, lip), max(wall.mul(lipInterior.oneMinus()), lip.sub(lipInterior).mul(body.oneMinus())), septa.mul(lip.oneMinus())))
  })
  return result
}, {
  p: 'vec3',
  pixel: 'float',
  chambers: 'float',
  return: 'vec3',
})
