import type {IronTable} from '#src/lib/gallery/ironTable.ts'
import type {IronTableHole} from '#src/lib/gallery/IronTableGeometry.ts'
import type {Surface} from './finish.ts'
import type {Frame} from './frame.ts'
import type {Section} from './slab.ts'
import type {MeshStandardNodeMaterial} from 'three/webgpu'

import {cutOf, enamel, surface} from './finish.ts'
import {frame} from './frame.ts'
import {slab} from './slab.ts'
import soapstone from './soapstone.ts'

export type Design = Frame & {
  finish: (fields: Surface) => MeshStandardNodeMaterial
  radius: number
  section: (thickness: number) => Section
}

export const furnitureGeometry = (table: IronTable, holes: ReadonlyArray<IronTableHole> = []) => ({
  top: slab(table, holes, soapstone.radius, soapstone.section(table.top)),
  frame: frame(table, soapstone, holes.length > 0),
})

let finishes: {
  iron: MeshStandardNodeMaterial
  stone: MeshStandardNodeMaterial
} | undefined
/**
 * What an iron table shows: a slab of oiled soapstone, cut from another part of the block for every `seed` and with any `holes` through it, on a frame of enameled cast iron. It collides as the plainer `IronTableGeometry`.
 * All tables share the page’s only two materials, whose graphs take longer to build than everything else about them, so its meshes have to carry its `cut` as `userData.cut`.
 */
export default function furnish(table: IronTable, seed: number, holes?: ReadonlyArray<IronTableHole>) {
  const {frame: base, top} = furnitureGeometry(table, holes)
  finishes ??= {
    iron: enamel(soapstone),
    stone: soapstone.finish(surface(soapstone.radius)),
  }
  return {
    ...finishes,
    cut: cutOf(table, seed),
    frame: base,
    top,
    dispose() {
      top.dispose()
      base.dispose()
    },
  }
}
