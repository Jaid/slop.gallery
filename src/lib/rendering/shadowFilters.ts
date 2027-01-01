import {graphicsProfile} from './graphicsMode.ts'
import {getShadowProps} from './shadowFilterNodes.ts'

const {lampShadowRadius, shadowMapScale, shadowSamples} = graphicsProfile

/**
 * Shadow props for a lamp whose map is `mapSize` texels wide in heavy graphics, scaled to the graphics mode.
 * The filter radius grows with the map, so a larger map keeps the penumbra’s width and only resolves it finer.
 * A `softenable` point light’s shadow blurs wider whenever its shadow asks for it, see `softenShadow`.
 */
export const getLampShadowProps = (mapSize: number, {isPoint = false, softenable = false}: {
  isPoint?: boolean
  softenable?: boolean
} = {}) => getShadowProps({
  isPoint,
  mapSize: mapSize * shadowMapScale,
  radius: lampShadowRadius ?? shadowMapScale,
  samples: shadowSamples,
  softenable,
})
