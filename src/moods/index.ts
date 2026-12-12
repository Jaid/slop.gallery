import type Mood from './base/Mood.ts'
import type MoodScreen from './base/MoodScreen.ts'

import AntechamberMood from './antechamber/AntechamberMood.ts'
import ArenaMood from './arena/ArenaMood.ts'
import BanquetMood from './banquet/BanquetMood.ts'
import BastionMood from './bastion/BastionMood.ts'
import CellMood from './cell/CellMood.ts'
import ChristmasMood from './christmas/ChristmasMood.ts'
import ExhibitionMood from './exhibition/ExhibitionMood.ts'
import ForgeMood from './forge/ForgeMood.ts'
import FrostMood from './frost/FrostMood.ts'
import FusionMood from './fusion/FusionMood.ts'
import HalloweenMood from './halloween/HalloweenMood.ts'
import HallwayMood from './hallway/HallwayMood.ts'
import HorrorMood from './horror/HorrorMood.ts'
import ImpastoMood from './impasto/ImpastoMood.ts'
import LobbyMood from './lobby/LobbyMood.ts'
import LodgeMood from './lodge/LodgeMood.ts'
import MillenniumMood from './millennium/MillenniumMood.ts'
import MoonfallMood from './moonfall/MoonfallMood.ts'
import OculusMood from './oculus/OculusMood.ts'
import PachincoreMood from './pachincore/PachincoreMood.ts'
import PaintMood from './paint/PaintMood.ts'
import SalonMood from './salon/SalonMood.ts'
import ScribbleMood from './scribble/ScribbleMood.ts'
import SiennaMood from './sienna/SiennaMood.ts'
import SpookMood from './spook/SpookMood.ts'
import SupersamplingMood from './supersampling/SupersamplingMood.ts'
import VesperMood from './vesper/VesperMood.ts'

/** every mood there is by its id: those the rooms name as their own and those cast over the world, like the fusion’s and the orbs’, some of them ahead of their orb */
export const moods = {
  antechamber: new AntechamberMood,
  arena: new ArenaMood,
  banquet: new BanquetMood,
  bastion: new BastionMood,
  cell: new CellMood,
  christmas: new ChristmasMood,
  exhibition: new ExhibitionMood,
  forge: new ForgeMood,
  frost: new FrostMood,
  fusion: new FusionMood,
  halloween: new HalloweenMood,
  hallway: new HallwayMood,
  horror: new HorrorMood,
  impasto: new ImpastoMood,
  lobby: new LobbyMood,
  lodge: new LodgeMood,
  millennium: new MillenniumMood,
  moonfall: new MoonfallMood,
  oculus: new OculusMood,
  pachincore: new PachincoreMood,
  paint: new PaintMood,
  salon: new SalonMood,
  scribble: new ScribbleMood,
  sienna: new SiennaMood,
  spook: new SpookMood,
  supersampling: new SupersamplingMood,
  vesper: new VesperMood,
} as const

/** the id of one of the moods */
export type MoodId = keyof typeof moods

/** the screen shaders of every mood that has one, which the render pipeline builds in up front, so a mood coming over the world compiles nothing; each draws only while its mood shows */
export const moodScreens: ReadonlyArray<MoodScreen> = Object.values<Mood>(moods).flatMap(mood => mood.screen ?? [])

export type {default as Mood} from './base/Mood.ts'
export type {default as MoodScreen} from './base/MoodScreen.ts'
