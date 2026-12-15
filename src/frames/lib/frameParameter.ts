import optis from 'optis'
import readPermalink from 'read-permalink'

/** the ids of every frame there is, the default first; `index.ts` holds a frame for each, which lives in the folder of its id */
export const frameIds = ['classic', 'abyss', 'acrylic', 'adam', 'antler', 'auricular', 'barbizon', 'bleeding', 'brushes', 'burl', 'butcher', 'candlewax', 'canvas', 'casing', 'charred', 'checker', 'chevron', 'clockwork', 'coffer', 'coffin', 'containment', 'crate', 'deco', 'dichroic', 'empire', 'evergreen', 'evidence', 'fetters', 'flesh', 'float', 'florentine', 'frost', 'garland', 'gilding', 'gingerbread', 'ginkgo', 'glacier', 'glory', 'grip', 'harvest', 'impasto', 'impressionist', 'infested', 'kingfisher', 'kumiko', 'lancet', 'lantern', 'leather', 'louis', 'maelstrom', 'marbled', 'maw', 'meander', 'meteorite', 'mission', 'neon', 'oak', 'oklad', 'orbit', 'ossuary', 'palette', 'perspective', 'prism', 'ravenna', 'regolith', 'rift', 'ripple', 'rocaille', 'rowan', 'seance', 'sevres', 'sgraffito', 'slabs', 'smalti', 'strapwork', 'tramp', 'travertine', 'trickortreat', 'twig', 'velvet', 'vitrine', 'whistler'] as const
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
