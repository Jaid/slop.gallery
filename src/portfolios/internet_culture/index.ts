import Portfolio from '../base/Portfolio.ts'
import clickbaitTree from './artworks/clickbait-tree/meta.ts'
import datBoi from './artworks/dat-boi/meta.ts'
import noLonger from './artworks/no-longer/meta.ts'
import toothpasteDracula from './artworks/toothpaste-dracula/meta.ts'

export default new Portfolio('Internet Culture', {
  'clickbait-tree': clickbaitTree,
  'dat-boi': datBoi,
  'toothpaste-dracula': toothpasteDracula,
  'no-longer': noLonger,
})
