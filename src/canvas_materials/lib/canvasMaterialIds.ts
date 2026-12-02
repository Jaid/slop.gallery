/** The stock of every canvas material by its id, so tools can describe the finishes without importing their shaders. Keep existing ids for stored works and permalinks. */
export const canvasMaterialStocks = {
  linen: 'loom linen',
  impasto: 'knife impasto',
  nacre: 'abalone ground',
  rag: 'cold-press rag',
  wax: 'beeswax veil',
  baryta: 'satin baryta',
  moire: 'watered silk',
  silverplate: 'silver looking glass',
  trichrome: 'trichrome register',
  isogilt: 'contour foil stamping',
  'prism-sweep': 'RGB exposure foil',
  'intaglio-rare': 'three-plate engraving',
  craquelure: 'aged oil varnish',
  azulejo: 'tin-glazed tiles',
  guilloche: 'enamel on engine-turned silver',
  'diamond-dust': 'crushed glass on silkscreen',
  'fern-ice': 'crystalline frost on glass',
  'lantern-paper': 'cut-paper lantern',
  bloodshot: 'veined membrane',
  'knife-fan': 'heavy oil fans',
  filbert: 'brushed gouache',
  'spirit-plate': 'spectral double exposure',
} as const

export type CanvasMaterialId = keyof typeof canvasMaterialStocks
export const canvasMaterialIds: ReadonlyArray<CanvasMaterialId> = Object.keys(canvasMaterialStocks) as Array<CanvasMaterialId>

/** Whether the value is the id of a canvas material. */
export const isCanvasMaterialId = (value: unknown): value is CanvasMaterialId => typeof value === 'string' && Object.hasOwn(canvasMaterialStocks, value)
