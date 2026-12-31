import type {Outline} from './profile.ts'
import type {Vec3} from 'math'
import type {WoodFinish, WoodGrainSource} from 'wood-materials'

import {Color} from 'three/webgpu'
import WoodMaterial, {timbers, WoodColor} from 'wood-materials'

import metal from '#src/lib/materials/metals.ts'

import {level, profile, rectangle, Surface} from './profile.ts'

/** Warm gold leaf under clear lacquer. It reflects the studio, as reflections of the scene would only flicker on glints this thin. */
const gilt = {
  title: 'Gilt lacquer',
  color: 0xAB_6E_23,
  metalness: 0,
  roughness: 0.3,
  reflections: 1.42,
  lacquer: {
    amount: 0.95,
    roughness: 0.22,
  },
}

/** Builds a piece of furniture against a wall, in millimeters: its front faces +z, it stands on y = 0 and the baseboard is right behind z = 0. */
export default class Cabinet {
  readonly brass = new Surface(metal(gilt), -2)
  private readonly boxes: Array<{
    half: Vec3
    position: Vec3
  }> = []
  private readonly finishes = [this.brass]
  private readonly hulls: Array<Float32Array> = []

  /** Finishes it with a top `thickness` thick at `height`, whose edge carries a fine raised bead that keeps orbs from rolling off, `width` of its flat field standing on one box from `back` to `front`. */
  assemble(outline: Outline, height: number, thickness: number, bead: Surface, [width, back, front]: readonly [width: number, back: number, front: number]) {
    const rise = 16
    const lip = new Surface(bead.material)
    profile(outline, level, [
      [lip, 0, height],
      [lip, 2, height + rise - 4],
      [lip, 6, height + rise],
      [lip, 13, height + rise],
      [lip, 17, height + rise - 3],
      [lip, 23, height],
    ], true)
    const offset = bead.positions.length / 3
    bead.positions.push(...lip.positions)
    for (const index of lip.indices) {
      bead.indices.push(offset + index)
    }
    // A flat-bottomed pickup creeps on a convex hull and can even sink into it in Rapier, so the whole field is one box, as deep as a drawer. Only the curved margin and the bead are triangles.
    const center = (back + front) / 2
    this.box(0, height - 60, center, width, 120, front - back)
    lip.field(outline(23), height, level, [rectangle(0, -center, width, front - back)(0)])
    profile(outline, level, [[lip, 0, height - 12], [lip, 0, height]])
    this.slab(outline, 0, height - thickness, height - 12)
    const top: [Float32Array, Uint32Array] = [Float32Array.from(lip.positions, v => v / 1000), Uint32Array.from(lip.indices)]
    const meshes = this.finishes.toSorted((a, b) => a.order - b.order).map(surface => ({
      material: surface.material,
      geometry: surface.geometry(),
    }))
    const {boxes, hulls} = this
    return {
      boxes,
      hulls,
      meshes,
      top,
      dispose() {
        for (const {material, geometry} of meshes) {
          geometry.dispose()
          // The metals belong to the whole gallery.
          if (material instanceof WoodMaterial) {
            material.dispose()
          }
        }
      },
    }
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number) {
    this.boxes.push({
      half: [w / 2000, h / 2000, d / 2000],
      position: [x / 1000, y / 1000, z / 1000],
    })
  }

  hull(points: Array<Vec3>) {
    this.hulls.push(Float32Array.from(points.flat(), v => v / 1000))
  }

  /** The solid under a curved outline in plan. */
  slab(outline: Outline, inset: number, bottom: number, top: number) {
    this.hull(outline(inset).flatMap(([x, y]) => [level(x, y, bottom), level(x, y, top)]))
  }

  /** Painted ash, with a ghost of its grain in the lacquer. */
  stain(title: string, dark: number, light: number) {
    // Little of the figure shows, so its darker bands are most of the way to the lighter ones.
    const [from, to] = [new Color(dark), new Color(light)]
    const bands = [0.23, 0.77].map(share => from.clone().lerp(to, share))
    return this.wood({
      timber: {
        ...timbers.ash,
        title,
        color: new WoodColor({
          dark: bands[0],
          light: bands[1],
          ring: light,
          variation: 0,
        }),
        rays: 0,
      },
      roughness: 0.44,
      gloss: 0.24,
      glossRoughness: 0.29,
      scale: 0.38,
    })
  }

  /** A part of the piece in a wood, whose grain runs along x by default. */
  wood(finish: WoodFinish, grain: WoodGrainSource = 'x') {
    const piece = new Surface(new WoodMaterial(finish, {grain}))
    this.finishes.push(piece)
    return piece
  }
}
