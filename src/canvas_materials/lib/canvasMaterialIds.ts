/** The lightweight canvas material catalog, in registry order: reading a name or validating an id never loads a shader. */
export const canvasMaterialLabels = {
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
  cyanotype: 'Prussian blue contact print',
  marquetry: 'oiled herringbone veneer',
  phosphor: 'aperture-grille CRT',
  lithophane: 'backlit carved porcelain',
  verdigris: 'patinated copper',
} as const

export type CanvasMaterialId = keyof typeof canvasMaterialLabels
export const canvasMaterialIds = Object.keys(canvasMaterialLabels) as ReadonlyArray<CanvasMaterialId>

/** Whether the value is the id of a canvas material. */
export const isCanvasMaterialId = (value: unknown): value is CanvasMaterialId => typeof value === 'string' && Object.hasOwn(canvasMaterialLabels, value)
