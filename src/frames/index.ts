import type PortraitFrame from './base/PortraitFrame.ts'
import type {PortraitFrameId} from './lib/frameParameter.ts'

import AbyssFrame from './abyss/AbyssFrame.ts'
import AcrylicFrame from './acrylic/AcrylicFrame.ts'
import AdamFrame from './adam/AdamFrame.ts'
import AntlerFrame from './antler/AntlerFrame.ts'
import AuricularFrame from './auricular/AuricularFrame.ts'
import BarbizonFrame from './barbizon/BarbizonFrame.ts'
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
import ClockworkFrame from './clockwork/ClockworkFrame.ts'
import CofferFrame from './coffer/CofferFrame.ts'
import CoffinFrame from './coffin/CoffinFrame.ts'
import ContainmentFrame from './containment/ContainmentFrame.ts'
import CrateFrame from './crate/CrateFrame.ts'
import DecoFrame from './deco/DecoFrame.ts'
import DichroicFrame from './dichroic/DichroicFrame.ts'
import EmpireFrame from './empire/EmpireFrame.ts'
import EvergreenFrame from './evergreen/EvergreenFrame.ts'
import EvidenceFrame from './evidence/EvidenceFrame.ts'
import FettersFrame from './fetters/FettersFrame.ts'
import FleshFrame from './flesh/FleshFrame.ts'
import FloatFrame from './float/FloatFrame.ts'
import FlorentineFrame from './florentine/FlorentineFrame.ts'
import FrostFrame from './frost/FrostFrame.ts'
import GarlandFrame from './garland/GarlandFrame.ts'
import GildingFrame from './gilding/GildingFrame.ts'
import GingerbreadFrame from './gingerbread/GingerbreadFrame.ts'
import GinkgoFrame from './ginkgo/GinkgoFrame.ts'
import GlacierFrame from './glacier/GlacierFrame.ts'
import GloryFrame from './glory/GloryFrame.ts'
import GripFrame from './grip/GripFrame.ts'
import HarvestFrame from './harvest/HarvestFrame.ts'
import ImpastoFrame from './impasto/ImpastoFrame.ts'
import ImpressionistFrame from './impressionist/ImpressionistFrame.ts'
import InfestedFrame from './infested/InfestedFrame.ts'
import KingfisherFrame from './kingfisher/KingfisherFrame.ts'
import KumikoFrame from './kumiko/KumikoFrame.ts'
import LancetFrame from './lancet/LancetFrame.ts'
import LanternFrame from './lantern/LanternFrame.ts'
import LeatherFrame from './leather/LeatherFrame.ts'
import {frameIds, readFrame} from './lib/frameParameter.ts'
import LouisFrame from './louis/LouisFrame.ts'
import MaelstromFrame from './maelstrom/MaelstromFrame.ts'
import MarbledFrame from './marbled/MarbledFrame.ts'
import MawFrame from './maw/MawFrame.ts'
import MeanderFrame from './meander/MeanderFrame.ts'
import MeteoriteFrame from './meteorite/MeteoriteFrame.ts'
import MissionFrame from './mission/MissionFrame.ts'
import NeonFrame from './neon/NeonFrame.ts'
import OakFrame from './oak/OakFrame.ts'
import OkladFrame from './oklad/OkladFrame.ts'
import OrbitFrame from './orbit/OrbitFrame.ts'
import OssuaryFrame from './ossuary/OssuaryFrame.ts'
import PaletteFrame from './palette/PaletteFrame.ts'
import PerspectiveFrame from './perspective/PerspectiveFrame.ts'
import PrismFrame from './prism/PrismFrame.ts'
import RavennaFrame from './ravenna/RavennaFrame.ts'
import RegolithFrame from './regolith/RegolithFrame.ts'
import RiftFrame from './rift/RiftFrame.ts'
import RippleFrame from './ripple/RippleFrame.ts'
import RocailleFrame from './rocaille/RocailleFrame.ts'
import RowanFrame from './rowan/RowanFrame.ts'
import SeanceFrame from './seance/SeanceFrame.ts'
import SevresFrame from './sevres/SevresFrame.ts'
import SgraffitoFrame from './sgraffito/SgraffitoFrame.ts'
import SlabsFrame from './slabs/SlabsFrame.ts'
import SmaltiFrame from './smalti/SmaltiFrame.ts'
import StrapworkFrame from './strapwork/StrapworkFrame.ts'
import TrampFrame from './tramp/TrampFrame.ts'
import TravertineFrame from './travertine/TravertineFrame.ts'
import TrickOrTreatFrame from './trickortreat/TrickOrTreatFrame.ts'
import TwigFrame from './twig/TwigFrame.ts'
import VelvetFrame from './velvet/VelvetFrame.ts'
import VitrineFrame from './vitrine/VitrineFrame.ts'
import WhistlerFrame from './whistler/WhistlerFrame.ts'

/** the frame of every work whose room has none of its own */
export const classicFrame = new ClassicFrame
/** every frame there is by its id */
export const frames = {
  classic: classicFrame,
  abyss: new AbyssFrame,
  acrylic: new AcrylicFrame,
  adam: new AdamFrame,
  antler: new AntlerFrame,
  auricular: new AuricularFrame,
  barbizon: new BarbizonFrame,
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
  clockwork: new ClockworkFrame,
  coffer: new CofferFrame,
  coffin: new CoffinFrame,
  containment: new ContainmentFrame,
  crate: new CrateFrame,
  deco: new DecoFrame,
  dichroic: new DichroicFrame,
  empire: new EmpireFrame,
  evergreen: new EvergreenFrame,
  evidence: new EvidenceFrame,
  fetters: new FettersFrame,
  flesh: new FleshFrame,
  float: new FloatFrame,
  florentine: new FlorentineFrame,
  frost: new FrostFrame,
  garland: new GarlandFrame,
  gilding: new GildingFrame,
  gingerbread: new GingerbreadFrame,
  ginkgo: new GinkgoFrame,
  glacier: new GlacierFrame,
  glory: new GloryFrame,
  grip: new GripFrame,
  harvest: new HarvestFrame,
  impasto: new ImpastoFrame,
  impressionist: new ImpressionistFrame,
  infested: new InfestedFrame,
  kingfisher: new KingfisherFrame,
  kumiko: new KumikoFrame,
  lancet: new LancetFrame,
  lantern: new LanternFrame,
  leather: new LeatherFrame,
  louis: new LouisFrame,
  maelstrom: new MaelstromFrame,
  marbled: new MarbledFrame,
  maw: new MawFrame,
  meander: new MeanderFrame,
  meteorite: new MeteoriteFrame,
  mission: new MissionFrame,
  neon: new NeonFrame,
  oak: new OakFrame,
  oklad: new OkladFrame,
  orbit: new OrbitFrame,
  ossuary: new OssuaryFrame,
  palette: new PaletteFrame,
  perspective: new PerspectiveFrame,
  prism: new PrismFrame,
  ravenna: new RavennaFrame,
  regolith: new RegolithFrame,
  rift: new RiftFrame,
  ripple: new RippleFrame,
  rocaille: new RocailleFrame,
  rowan: new RowanFrame,
  seance: new SeanceFrame,
  sevres: new SevresFrame,
  sgraffito: new SgraffitoFrame,
  slabs: new SlabsFrame,
  smalti: new SmaltiFrame,
  strapwork: new StrapworkFrame,
  tramp: new TrampFrame,
  travertine: new TravertineFrame,
  trickortreat: new TrickOrTreatFrame,
  twig: new TwigFrame,
  velvet: new VelvetFrame,
  vitrine: new VitrineFrame,
  whistler: new WhistlerFrame,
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
