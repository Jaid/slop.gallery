import AnvilRing from './AnvilRing.ts'
import BlueFlagRing from './BlueFlagRing.ts'
import BorealisRing from './BorealisRing.ts'
import ChiffonRing from './ChiffonRing.ts'
import ContactRing from './ContactRing.ts'
import CosmicWebRing from './CosmicWebRing.ts'
import CrownRing from './CrownRing.ts'
import CrystalGlassRing from './CrystalGlassRing.ts'
import CullinanRing from './CullinanRing.ts'
import DetonationRing from './DetonationRing.ts'
import DispersionRing from './DispersionRing.ts'
import EclipseRing from './EclipseRing.ts'
import EinsteinCrossRing from './EinsteinCrossRing.ts'
import EmbersRing from './EmbersRing.ts'
import FiligreeRing from './FiligreeRing.ts'
import JumpRing from './JumpRing.ts'
import MatrioshkaRing from './MatrioshkaRing.ts'
import MeteorShowerRing from './MeteorShowerRing.ts'
import MurmurationRing from './MurmurationRing.ts'
import NecklaceNebulaRing from './NecklaceNebulaRing.ts'
import NoneRing from './NoneRing.ts'
import PinwheelRing from './PinwheelRing.ts'
import PlasmaRing from './PlasmaRing.ts'
import ProcessionRing from './ProcessionRing.ts'
import RemnantRing from './RemnantRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import SignalLossRing from './SignalLossRing.ts'
import SlingshotRing from './SlingshotRing.ts'
import SombreroRing from './SombreroRing.ts'
import StarTrailsRing from './StarTrailsRing.ts'
import StillWaterRing from './StillWaterRing.ts'
import TeslaRing from './TeslaRing.ts'
import VillarceauRing from './VillarceauRing.ts'
import VortexRingRing from './VortexRingRing.ts'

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
  new ChiffonRing,
  new MeteorShowerRing,
  new AnvilRing,
  new DispersionRing,
  new CullinanRing,
  new TeslaRing,
  new PlasmaRing,
  new StillWaterRing,
  new SlingshotRing,
  new NecklaceNebulaRing,
  new ProcessionRing,
  new VortexRingRing,
  new EclipseRing,
  new SignalLossRing,
  new BorealisRing,
  new StarTrailsRing,
  new MurmurationRing,
  new CosmicWebRing,
  new BlueFlagRing,
  new PinwheelRing,
  new SombreroRing,
  new CrystalGlassRing,
  new CrownRing,
  new RemnantRing,
  new VillarceauRing,
  new ContactRing,
  new EinsteinCrossRing,
  new FiligreeRing,
  new JumpRing,
  new MatrioshkaRing,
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
