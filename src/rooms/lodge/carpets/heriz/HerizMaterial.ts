import type {Cords} from '../base/ClothMaterial.ts'

import ClothMaterial from '../base/ClothMaterial.ts'
import Chart from '../lib/Chart.ts'
import pile from '../lib/pile.ts'
import Spool from '../lib/Spool.ts'
import drawHeriz, {columns, knot, rows} from './drawing.ts'

/** Hand-knotted wool, clipped to a deep pile. Every knot takes its dye whole from a quarter of the chart, a texel per knot. */
export default class HerizMaterial extends ClothMaterial {
  constructor(fringe: Cords) {
    super('Heriz')
    const {pixel, place} = this
    const spool = new Spool('heriz')
    this.own(spool.map)
    const paper = drawHeriz()
    const chart = new Chart({
      cell: knot,
      columns,
      dye: (column, row) => paper.at(column, row),
      name: 'Heriz',
      quartered: true,
      rows,
    })
    this.own(chart.map)
    const wool = pile({
      pixel,
      place,
      spool,
      tuft: knot,
    })
    // Every dye lot took a little differently, in bands along the rows.
    const lot = spool.readBroad(wool.row, 0.5, 8).toVar('herizLot')
    const abrash = lot.r.mul(0.26).add(lot.g.mul(0.14)).add(wool.patch.z.mul(0.14)).add(1)
    this.weave({
      color: wool.color(chart.read(wool.thread, place, 0.45).rgb.mul(abrash)),
      fuzz: 0.75,
      slope: wool.slope,
    }, fringe)
    this.roughnessNode = wool.roughness
  }
}
