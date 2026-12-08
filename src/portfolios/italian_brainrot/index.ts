import Portfolio from '../base/Portfolio.ts'
import ballerinaCappuccina from './artworks/ballerina-cappuccina/meta.ts'
import bombardiroCrocodilo from './artworks/bombardiro-crocodilo/meta.ts'
import bonecaAmbalabu from './artworks/boneca-ambalabu/meta.ts'
import chimpanziniBananini from './artworks/chimpanzini-bananini/meta.ts'
import frigoCamelo from './artworks/frigo-camelo/meta.ts'
import liriliLarila from './artworks/lirili-larila/meta.ts'
import tralaleroTralala from './artworks/tralalero-tralala/meta.ts'
import trippiTroppi from './artworks/trippi-troppi/meta.ts'
import tungTungTungSahur from './artworks/tung-tung-tung-sahur/meta.ts'
import udinDinDinDinDun from './artworks/udin-din-din-din-dun/meta.ts'

export default new Portfolio('Italian Brainrot', {
  'bombardiro-crocodilo': bombardiroCrocodilo,
  'chimpanzini-bananini': chimpanziniBananini,
  'tung-tung-tung-sahur': tungTungTungSahur,
  'boneca-ambalabu': bonecaAmbalabu,
  'udin-din-din-din-dun': udinDinDinDinDun,
  'lirili-larila': liriliLarila,
  'trippi-troppi': trippiTroppi,
  'ballerina-cappuccina': ballerinaCappuccina,
  'frigo-camelo': frigoCamelo,
  'tralalero-tralala': tralaleroTralala,
})
