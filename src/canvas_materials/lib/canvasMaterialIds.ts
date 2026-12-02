/** The finishes made for the orbs, one per kind. */
export const orbCanvasMaterialIds = ['rime-glass', 'lantern-wax', 'blood-lacquer', 'knife-ridges', 'brushed-gesso', 'spirit-gauze', 'clear-glaze'] as const
export type OrbCanvasMaterialId = typeof orbCanvasMaterialIds[number]

/** the ids of every canvas material there is; `index.ts` holds one of each, which lives in the folder of its id */
export const canvasMaterialIds = ['linen', 'impasto', 'nacre', 'rag', 'wax', 'baryta', 'moire', 'silverplate', 'trichrome', 'isogilt', 'prism-sweep', 'intaglio-rare', 'craquelure', 'azulejo', 'guilloche', 'diamond-dust', ...orbCanvasMaterialIds] as const
/** the id of one of the canvas materials */
export type CanvasMaterialId = typeof canvasMaterialIds[number]

/** Whether the value is the id of a canvas material. */
export const isCanvasMaterialId = (value: unknown): value is CanvasMaterialId => (canvasMaterialIds as ReadonlyArray<unknown>).includes(value)
