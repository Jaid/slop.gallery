import AnvilRing from './AnvilRing.ts'
import ArgusRing from './ArgusRing.ts'
import BorealisRing from './BorealisRing.ts'
import BraidRing from './BraidRing.ts'
import CausticsRing from './CausticsRing.ts'
import CometsRing from './CometsRing.ts'
import CrownRing from './CrownRing.ts'
import CullinanRing from './CullinanRing.ts'
import DetonationRing from './DetonationRing.ts'
import DysonRing from './DysonRing.ts'
import EclipseRing from './EclipseRing.ts'
import EmbersRing from './EmbersRing.ts'
import GlitchRing from './GlitchRing.ts'
import GyroscopeRing from './GyroscopeRing.ts'
import HopfRing from './HopfRing.ts'
import HyperspaceRing from './HyperspaceRing.ts'
import IrisRing from './IrisRing.ts'
import JuliaRing from './JuliaRing.ts'
import KilonovaRing from './KilonovaRing.ts'
import MurmurationRing from './MurmurationRing.ts'
import NecklaceRing from './NecklaceRing.ts'
import NoneRing from './NoneRing.ts'
import PerseidsRing from './PerseidsRing.ts'
import PinwheelRing from './PinwheelRing.ts'
import PolarisRing from './PolarisRing.ts'
import PrismRing from './PrismRing.ts'
import QuasarRing from './QuasarRing.ts'
import RipplesRing from './RipplesRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import SlingshotRing from './SlingshotRing.ts'
import SombreroRing from './SombreroRing.ts'
import TeslaRing from './TeslaRing.ts'
import TokamakRing from './TokamakRing.ts'
import VaporRing from './VaporRing.ts'

/** the portal’s own shockwave, which also draws the shockwaves that are none of the moments’, the recoil’s and a fizzle’s pop */
export const shockwaveRing = new ShockwaveRing
/**
 * Every portal ring there is, of which each moment of a fusion draws one in every portal of a game, see `moments.ts`, unless it draws none.
 * The order counts: seeds roll a moment’s ring by its place in this list, and the default seed takes the first.
 */
export const portalRings = [
  new EmbersRing,
  shockwaveRing,
  new DetonationRing,
  new BraidRing,
  new PerseidsRing,
  new AnvilRing,
  new PrismRing,
  new CullinanRing,
  new TeslaRing,
  new TokamakRing,
  new RipplesRing,
  new SlingshotRing,
  new NecklaceRing,
  new CometsRing,
  new VaporRing,
  new EclipseRing,
  new GlitchRing,
  new BorealisRing,
  new PolarisRing,
  new MurmurationRing,
  new ArgusRing,
  new IrisRing,
  new PinwheelRing,
  new SombreroRing,
  new CausticsRing,
  new CrownRing,
  new KilonovaRing,
  new HopfRing,
  new GyroscopeRing,
  new QuasarRing,
  new JuliaRing,
  new HyperspaceRing,
  new DysonRing,
] as const
/** no ring at all, for a moment that sends out no shockwave, which no seed rolls */
export const noneRing = new NoneRing
/** what a moment of a fusion may draw: one of the portal rings, or none */
export const ringChoices = [...portalRings, noneRing] as const

/** the id of what a moment of a fusion may draw: one of the portal rings, or `none` */
export type PortalRingId = typeof ringChoices[number]['id']
/** what a moment of a fusion draws by itself: one of the portal rings or none, by its id, or `rolled` for the one the environment seed rolls for it */
export type RingDesign = PortalRingId | 'rolled'

export type {default as PortalRing, RingInputs, RingMatter, RingWay} from './base/PortalRing.ts'
