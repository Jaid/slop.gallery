import Portfolio from '../base/Portfolio.ts'
import simonsPelican from './artworks/simons-pelican/meta.ts'
import smoothOperator from './artworks/smooth-operator/meta.ts'

export default new Portfolio({
  'smooth-operator': smoothOperator,
  'simons-pelican': simonsPelican,
})
