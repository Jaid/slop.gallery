import AccretionRing from './AccretionRing.ts'
import ArmillaryRing from './ArmillaryRing.ts'
import AuroraRing from './AuroraRing.ts'
import BokehRing from './BokehRing.ts'
import BraidRing from './BraidRing.ts'
import CausticsRing from './CausticsRing.ts'
import CometsRing from './CometsRing.ts'
import CrownRing from './CrownRing.ts'
import DysonRing from './DysonRing.ts'
import EclipseRing from './EclipseRing.ts'
import EinsteinRing from './EinsteinRing.ts'
import EnergyRing from './EnergyRing.ts'
import FerrofluidRing from './FerrofluidRing.ts'
import FirefliesRing from './FirefliesRing.ts'
import GalaxyRing from './GalaxyRing.ts'
import GlitchRing from './GlitchRing.ts'
import HyperspaceRing from './HyperspaceRing.ts'
import InfinityRing from './InfinityRing.ts'
import IrisRing from './IrisRing.ts'
import JuliaRing from './JuliaRing.ts'
import MoltenRing from './MoltenRing.ts'
import NeonRing from './NeonRing.ts'
import NoneRing from './NoneRing.ts'
import ParallaxRing from './ParallaxRing.ts'
import PrismRing from './PrismRing.ts'
import ReactorRing from './ReactorRing.ts'
import RemnantRing from './RemnantRing.ts'
import RipplesRing from './RipplesRing.ts'
import SaturnRing from './SaturnRing.ts'
import ShockwaveRing from './ShockwaveRing.ts'
import ShootingStarsRing from './ShootingStarsRing.ts'
import SpeckleRing from './SpeckleRing.ts'
import SupernovaRing from './SupernovaRing.ts'
import VaporRing from './VaporRing.ts'

/** the portal’s own shockwave, which also draws the shockwaves that are none of the moments’, the recoil’s and a fizzle’s pop */
export const shockwaveRing = new ShockwaveRing
/**
 * Every portal ring there is, of which each moment of a fusion draws one in every portal of a game, see `moments.ts`, unless it draws none.
 * The order counts: seeds roll a moment’s ring by its place in this list, and the default seed takes the first.
 */
export const portalRings = [
  new SpeckleRing,
  shockwaveRing,
  new BraidRing,
  new ShootingStarsRing,
  new PrismRing,
  new EnergyRing,
  new RipplesRing,
  new CometsRing,
  new VaporRing,
  new EclipseRing,
  new GlitchRing,
  new AuroraRing,
  new FirefliesRing,
  new NeonRing,
  new AccretionRing,
  new BokehRing,
  new IrisRing,
  new GalaxyRing,
  new CausticsRing,
  new CrownRing,
  new RemnantRing,
  new MoltenRing,
  new ArmillaryRing,
  new SupernovaRing,
  new ParallaxRing,
  new SaturnRing,
  new ReactorRing,
  new EinsteinRing,
  new JuliaRing,
  new InfinityRing,
  new HyperspaceRing,
  new FerrofluidRing,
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
