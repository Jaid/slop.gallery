import type Portfolio from './base/Portfolio.ts'

import historyOfGenerativeAi from './history_of_generative_ai/index.ts'
import informationTechnology from './information_technology/index.ts'
import internetCulture from './internet_culture/index.ts'
import italianBrainrot from './italian_brainrot/index.ts'
import slopGallery from './slop_gallery/index.ts'
import tpot from './tpot/index.ts'

/** every portfolio by its id, which is its folder’s name */
export const portfolios = {
  slop_gallery: slopGallery,
  italian_brainrot: italianBrainrot,
  internet_culture: internetCulture,
  history_of_generative_ai: historyOfGenerativeAi,
  tpot,
  information_technology: informationTechnology,
} as const satisfies Record<string, Portfolio>

/** every portfolio, in the order of {@link portfolios}, which is the order a world that picks them all lists their works in */
export const allPortfolios: ReadonlyArray<Portfolio> = Object.values(portfolios)

/** every work of every portfolio, for whatever takes any of them, like scripts and checks */
export const allArtworks = allPortfolios.flatMap(portfolio => portfolio.artworks)

export type {ArtworkMeta, default as Portfolio} from './base/Portfolio.ts'
