import Portfolio from '../base/Portfolio.ts'
import carScreamer from './artworks/car-screamer/meta.ts'
import clickbaitTree from './artworks/clickbait-tree/meta.ts'
import datBoi from './artworks/dat-boi/meta.ts'
import e from './artworks/e/meta.ts'
import fukounaShoujo from './artworks/fukouna-shoujo/meta.ts'
import harryDresden from './artworks/harry-dresden/meta.ts'
import metaverse from './artworks/metaverse/meta.ts'
import nikitaBoar from './artworks/nikita-boar/meta.ts'
import noLonger from './artworks/no-longer/meta.ts'
import rtxMorshu from './artworks/rtx-morshu/meta.ts'
import thanksLori from './artworks/thanks-lori/meta.ts'
import toothpasteDracula from './artworks/toothpaste-dracula/meta.ts'
import vance from './artworks/vance/meta.ts'

export default new Portfolio('Internet Culture', {
  'clickbait-tree': clickbaitTree,
  'dat-boi': datBoi,
  'toothpaste-dracula': toothpasteDracula,
  'no-longer': noLonger,
  'nikita-boar': nikitaBoar,
  'thanks-lori': thanksLori,
  metaverse,
  vance,
  'car-screamer': carScreamer,
  e,
  'fukouna-shoujo': fukounaShoujo,
  'rtx-morshu': rtxMorshu,
  'harry-dresden': harryDresden,
})
