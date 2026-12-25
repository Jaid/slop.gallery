import type {Parquet} from './woods.ts'

import {woodGraph} from 'wood-materials'

import LaidWoodMaterial, {satinVarnish} from './base/LaidWoodMaterial.ts'

/** Parquet (see `ParquetLayout`) that mirrors the room in heavy mode, by default under a satin varnish. */
export default class ParquetFloorMaterial extends LaidWoodMaterial {
  constructor(readonly parquet: Parquet, reflections = true, finish = satinVarnish) {
    super(woodGraph('parquet'), parquet.timber, reflections, finish)
    this.wood.setParquet(parquet.layout)
  }
}
