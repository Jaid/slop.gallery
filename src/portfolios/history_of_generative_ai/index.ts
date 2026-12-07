import Portfolio from '../base/Portfolio.ts'
import simonsPelican from './artworks/simons-pelican/meta.ts'
import smoothOperator from './artworks/smooth-operator/meta.ts'
import warmAndAlive from './artworks/warm-and-alive/meta.ts'

export default new Portfolio('History of Generative AI', {
  'smooth-operator': smoothOperator,
  'simons-pelican': simonsPelican,
  'warm-and-alive': warmAndAlive,
})
