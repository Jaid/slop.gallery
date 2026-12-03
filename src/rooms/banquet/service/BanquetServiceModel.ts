import type {FoodPiece} from './modeling.ts'

import PearlMaterial from '#src/frames/oklad/PearlMaterial.ts'
import {banquetSettings} from '#src/lib/gallery/banquet.ts'

import FoodMaterial from './FoodMaterial.ts'
import honeycombAndPears from './honeycomb.ts'
import oysters, {oysterMaterial} from './oysters.ts'
import {plateGeometry, porcelainMaterial} from './plate.ts'
import spaghetti, {noodleMaterial} from './spaghetti.ts'
import swan from './swan.ts'

// The pumpkin belongs to the curio system. Only its porcelain stays when someone picks it up.
const menu = {
  oysters: {
    title: 'Oysters on the half shell',
    serve: oysters,
  },
  spaghetti: {
    title: 'Spaghetti and meatballs',
    serve: spaghetti,
  },
  honeycomb: {
    title: 'Honeycomb and golden pears',
    serve: honeycombAndPears,
  },
  swan: {
    title: 'Swan cream puff',
    serve: swan,
  },
} satisfies Record<Exclude<keyof typeof banquetSettings, 'pumpkin'>, {
  serve: (detail: number) => Array<FoodPiece>
  title: string
}>

/** Owned by the room. All five settings borrow one plate and the four still lifes share their food finishes. */
export default class BanquetServiceModel {
  readonly materials = {
    food: new FoodMaterial,
    noodles: noodleMaterial(),
    pearl: new PearlMaterial(0.38),
    shell: oysterMaterial(),
    porcelain: porcelainMaterial(),
  }
  readonly plate
  readonly servings

  constructor(detail: number) {
    this.plate = plateGeometry(detail)
    this.servings = (Object.keys(menu) as Array<keyof typeof menu>).map(id => ({
      id,
      title: menu[id].title,
      pieces: menu[id].serve(detail),
      center: banquetSettings[id],
    }))
  }

  dispose() {
    this.plate.dispose()
    for (const material of Object.values(this.materials)) {
      material.dispose()
    }
    for (const {pieces} of this.servings) {
      for (const {parts} of pieces) {
        for (const {geometry} of parts) {
          geometry.dispose()
        }
      }
    }
  }
}
