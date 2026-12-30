import type {IronTable} from '#src/lib/gallery/ironTable.ts'
import type {IronTableHole} from '#src/lib/gallery/IronTableGeometry.ts'
import type {Surface} from './finish.ts'
import type {Frame} from './frame.ts'
import type {Section} from './slab.ts'
import type {MeshStandardNodeMaterial} from 'three/webgpu'

import {enamel, surface} from './finish.ts'
import {frame} from './frame.ts'
import {slab} from './slab.ts'
import soapstone from './soapstone.ts'

export type Design = Frame & {
  finish: (fields: Surface, table: IronTable) => MeshStandardNodeMaterial
  radius: number
  section: (thickness: number) => Section
}

export const furnitureGeometry = (table: IronTable, holes: ReadonlyArray<IronTableHole> = []) => ({
  top: slab(table, holes, soapstone.radius, soapstone.section(table.top)),
  frame: frame(table, soapstone, holes.length > 0),
})

/** What an iron table shows: a slab of oiled soapstone, cut from another part of the block for every `seed` and with any `holes` through it, on a frame of enameled cast iron. It collides as the plainer `IronTableGeometry`. */
export default function furnish(table: IronTable, seed: number, holes?: ReadonlyArray<IronTableHole>) {
  const {top, frame: base} = furnitureGeometry(table, holes)
  const finish = soapstone.finish(surface(table, seed, soapstone.radius), table)
  const iron = enamel(soapstone, seed)
  return {
    top,
    frame: base,
    finish,
    iron,
    dispose() {
      top.dispose()
      base.dispose()
      finish.dispose()
      iron.dispose()
    },
  }
}
