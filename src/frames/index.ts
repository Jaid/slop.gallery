import type PortraitFrame from './base/PortraitFrame.ts'
import type {PortraitFrameId} from './lib/frameParameter.ts'

import BanneretFrame from './banneret/BanneretFrame.ts'
import BleedingFrame from './bleeding/BleedingFrame.ts'
import BrushesFrame from './brushes/BrushesFrame.ts'
import BurlFrame from './burl/BurlFrame.ts'
import ButcherFrame from './butcher/ButcherFrame.ts'
import CandlewaxFrame from './candlewax/CandlewaxFrame.ts'
import CanvasFrame from './canvas/CanvasFrame.ts'
import CasingFrame from './casing/CasingFrame.ts'
import CharredFrame from './charred/CharredFrame.ts'
import CheckerFrame from './checker/CheckerFrame.ts'
import ChevronFrame from './chevron/ChevronFrame.ts'
import ClassicFrame from './classic/ClassicFrame.ts'
import CofferFrame from './coffer/CofferFrame.ts'
import ConjurationFrame from './conjuration/ConjurationFrame.ts'
import CookiePlateFrame from './cookieplate/CookiePlateFrame.ts'
import EvergreenFrame from './evergreen/EvergreenFrame.ts'
import FettersFrame from './fetters/FettersFrame.ts'
import FleshFrame from './flesh/FleshFrame.ts'
import FloatFrame from './float/FloatFrame.ts'
import FlorentineFrame from './florentine/FlorentineFrame.ts'
import GildingFrame from './gilding/GildingFrame.ts'
import GinkgoFrame from './ginkgo/GinkgoFrame.ts'
import GlacierFrame from './glacier/GlacierFrame.ts'
import GraduatedFrame from './graduated/GraduatedFrame.ts'
import GripFrame from './grip/GripFrame.ts'
import HarvestFrame from './harvest/HarvestFrame.ts'
import ImpastoFrame from './impasto/ImpastoFrame.ts'
import ImpressionistFrame from './impressionist/ImpressionistFrame.ts'
import KumikoFrame from './kumiko/KumikoFrame.ts'
import LancetFrame from './lancet/LancetFrame.ts'
import LeatherFrame from './leather/LeatherFrame.ts'
import LebkuchenFrame from './lebkuchen/LebkuchenFrame.ts'
import {frameIds, readFrame} from './lib/frameParameter.ts'
import MarlyFrame from './marly/MarlyFrame.ts'
import MawFrame from './maw/MawFrame.ts'
import MeanderFrame from './meander/MeanderFrame.ts'
import MeteoriteFrame from './meteorite/MeteoriteFrame.ts'
import MissionFrame from './mission/MissionFrame.ts'
import NeonFrame from './neon/NeonFrame.ts'
import OkladFrame from './oklad/OkladFrame.ts'
import OrbitFrame from './orbit/OrbitFrame.ts'
import OssuaryFrame from './ossuary/OssuaryFrame.ts'
import PeppermintFrame from './peppermint/PeppermintFrame.ts'
import PerspectiveFrame from './perspective/PerspectiveFrame.ts'
import PrismFrame from './prism/PrismFrame.ts'
import PulloverFrame from './pullover/PulloverFrame.ts'
import RavennaFrame from './ravenna/RavennaFrame.ts'
import RegolithFrame from './regolith/RegolithFrame.ts'
import RippleFrame from './ripple/RippleFrame.ts'
import RowanFrame from './rowan/RowanFrame.ts'
import SgraffitoFrame from './sgraffito/SgraffitoFrame.ts'
import SheetPanFrame from './sheetpan/SheetPanFrame.ts'
import SlabsFrame from './slabs/SlabsFrame.ts'
import SmaltiFrame from './smalti/SmaltiFrame.ts'
import StagFrame from './stag/StagFrame.ts'
import StrapworkFrame from './strapwork/StrapworkFrame.ts'
import TrampFrame from './tramp/TrampFrame.ts'
import TravertineFrame from './travertine/TravertineFrame.ts'
import TrickOrTreatFrame from './trickortreat/TrickOrTreatFrame.ts'
import VanitasFrame from './vanitas/VanitasFrame.ts'
import VelvetFrame from './velvet/VelvetFrame.ts'
import VersaillesFrame from './versailles/VersaillesFrame.ts'

/** the frame of every work whose room has none of its own */
export const classicFrame = new ClassicFrame
/** every frame there is by its id */
export const frames = {
  classic: classicFrame,
  banneret: new BanneretFrame,
  bleeding: new BleedingFrame,
  brushes: new BrushesFrame,
  burl: new BurlFrame,
  butcher: new ButcherFrame,
  candlewax: new CandlewaxFrame,
  canvas: new CanvasFrame,
  casing: new CasingFrame,
  charred: new CharredFrame,
  checker: new CheckerFrame,
  chevron: new ChevronFrame,
  coffer: new CofferFrame,
  conjuration: new ConjurationFrame,
  cookieplate: new CookiePlateFrame,
  evergreen: new EvergreenFrame,
  fetters: new FettersFrame,
  flesh: new FleshFrame,
  float: new FloatFrame,
  florentine: new FlorentineFrame,
  gilding: new GildingFrame,
  ginkgo: new GinkgoFrame,
  glacier: new GlacierFrame,
  graduated: new GraduatedFrame,
  grip: new GripFrame,
  harvest: new HarvestFrame,
  impasto: new ImpastoFrame,
  impressionist: new ImpressionistFrame,
  kumiko: new KumikoFrame,
  lancet: new LancetFrame,
  leather: new LeatherFrame,
  lebkuchen: new LebkuchenFrame,
  marly: new MarlyFrame,
  maw: new MawFrame,
  meander: new MeanderFrame,
  meteorite: new MeteoriteFrame,
  mission: new MissionFrame,
  neon: new NeonFrame,
  oklad: new OkladFrame,
  orbit: new OrbitFrame,
  ossuary: new OssuaryFrame,
  peppermint: new PeppermintFrame,
  perspective: new PerspectiveFrame,
  prism: new PrismFrame,
  pullover: new PulloverFrame,
  ravenna: new RavennaFrame,
  regolith: new RegolithFrame,
  ripple: new RippleFrame,
  rowan: new RowanFrame,
  sgraffito: new SgraffitoFrame,
  sheetpan: new SheetPanFrame,
  slabs: new SlabsFrame,
  smalti: new SmaltiFrame,
  stag: new StagFrame,
  strapwork: new StrapworkFrame,
  tramp: new TrampFrame,
  travertine: new TravertineFrame,
  trickortreat: new TrickOrTreatFrame,
  vanitas: new VanitasFrame,
  velvet: new VelvetFrame,
  versailles: new VersaillesFrame,
} as const satisfies Record<PortraitFrameId, PortraitFrame>

const forcedFrameId = readFrame()

/** The frame a work wears: `?frame` wins over its own id, with Classic as the default. */
export function portraitFrame(id?: PortraitFrameId): PortraitFrame {
  return frames[forcedFrameId || id || 'classic']
}

/** The id of one of the {@link frames}. */
export function frameIdOf(frame: PortraitFrame): PortraitFrameId {
  const id = frameIds.find(candidate => frames[candidate] === frame)
  if (!id) {
    throw new Error(`The frame “${frame.title}” is none of the frames.`)
  }
  return id
}

export type {PortraitFrameId} from './lib/frameParameter.ts'
