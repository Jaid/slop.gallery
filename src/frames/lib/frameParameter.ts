import optis from 'optis'
import readPermalink from 'read-permalink'

/** the ids of every frame there is, the default first; `index.ts` holds a frame for each, which lives in the folder of its id */
export const frameIds = ['classic', 'banneret', 'bleeding', 'brushes', 'burl', 'butcher', 'candlewax', 'canvas', 'casing', 'charred', 'checker', 'chevron', 'coffer', 'conjuration', 'cookieplate', 'evergreen', 'fetters', 'flesh', 'float', 'florentine', 'gilding', 'ginkgo', 'glacier', 'graduated', 'grip', 'harvest', 'impasto', 'impressionist', 'kumiko', 'lancet', 'leather', 'lebkuchen', 'marly', 'maw', 'meander', 'meteorite', 'mission', 'neon', 'oklad', 'orbit', 'ossuary', 'peppermint', 'perspective', 'prism', 'pullover', 'ravenna', 'regolith', 'ripple', 'rowan', 'sgraffito', 'sheetpan', 'slabs', 'smalti', 'stag', 'strapwork', 'tramp', 'travertine', 'trickortreat', 'vanitas', 'velvet', 'versailles'] as const
/** the id of one of the frames */
export type PortraitFrameId = typeof frameIds[number]

const frameSchema = optis({
  defaults: {
    frame: '',
  },
  normalizations: {
    frame(value: unknown): PortraitFrameId | '' {
      return frameIds.find(id => id === value) ?? ''
    },
  },
})

/** Read the `?frame`, the id of a frame every work wears instead of its own, for comparing frames in any room; empty for none or an id no frame has. */
export function readFrame(input: URL | string = typeof location === 'undefined' ? '' : location.href): PortraitFrameId | '' {
  return readPermalink(input, {schema: frameSchema}).frame
}
