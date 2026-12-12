# Moods

A mood (`base/Mood.ts`) is a spell over the whole world while something casts it. Every mood lives in a folder of its own, `src/moods/<id>`, with whatever only it needs, like its ambience, and `index.ts` holds one of each by its id, which is how everything else refers to them: rooms name `mood: 'bastion'`, orbs `mood: 'horror'`, and `?mood` takes any of the ids.

A mood contributes any of four kinds of transformation, all optional, all fading in and out together at the mood’s strength, unless its ambience keeps a pace of its own:

| Kind | Members | Where it applies |
| --- | --- | --- |
| Color filters | `grade`, `lamps`, `fill` | `src/lib/rendering/moodGrade.ts` lays the gradient map over the finished frame after `renderOutput`; `lightLevels.ts` multiplies every light’s color by the tint of its kind. |
| Screen | `screen` | A `MoodScreen` (`base/MoodScreen.ts`) of the mood’s own, a shader drawn over the finished frame in display space, like the Atelier’s vignette of brush strokes. `src/lib/rendering/moodScreens.ts` builds every mood’s screen into the render pipeline once, after the gradient maps and before the dither, and runs each only while its mood shows, so a mood coming over the world compiles nothing. It takes the frame’s color in display space and returns it with the screen drawn over; the frame’s alpha stays as it is. Screens show in every graphics mode; `?show_wireframe` replaces the pipeline and shows none. |
| Ambience | `ambience`, `ambienceFade` | A centered `AmbienceLoop` class, made anew each time the mood begins, on the effects master. With an `ambienceFade`, it comes and goes at that pace and along that curve instead of along with the rest of the mood, which holds on until its loop is gone too, like a room’s music. |
| Sound transformer | `transformer` | A `SoundTransformer` in `SoundEngine.transformers`, which every sound of the world passes through, like a room’s `reverberation`. |

Two things cast moods, both asked for by `#component/Moods` every frame:

- The room the player is in, through its `mood` option, the id of a `RoomMood` (`base/RoomMood.ts`), usually the room’s own with its acoustics. Room moods come and go in 0.5 s both ways (`roomMoodFade`), so two rooms’ moods cross over evenly in a doorway, and a mood that both rooms name holds on. A room’s music keeps a pace of its own (`roomMusicFade`, see [Room music](#room-music)).
- The mood cast over the world: `?mood` or the one the `cast_mood` WebMCP tool cast since, otherwise the fusion’s while any portal is open, otherwise that of the prop held or viewed with V (an orb’s). In the Forge, a held magic item also casts the mood of the orb it steers the alchemy machine to: helmet → Spook, hatchet → Horror, painting set → Atelier, palette knife → Impasto and pumpkin → Halloween. Picking one up there or entering while holding one fades its mood in; releasing it or leaving fades it out. Inspection alone does not activate these items. The mapping lives in `src/lib/gallery/alchemy/steering.ts`, shared with the machine. These take turns: the next one fades in only once the last one is gone.

`MoodMixer` (`lib/MoodMixer.ts`) stacks every mood showing, the room’s beneath the cast one, each at its own eased progress: gradient maps one over the other (four at most, the faintest left out beyond), screens over them in the same order, light tints multiplied, loops summed, the views’ degrees added up and transformers chained (six links, see `src/lib/audio/readme.md`). N under `?development` cuts every mood at once, the rooms’ included, and brings the ones due back in full when lifted. `?fade=false` (`src/lib/fade.ts`) makes every fade a hard cut, so captures taken right after the camera jumped to another room show it as it is: each mood shows in full or not at all from one frame to the next, the cast ones swap within a frame instead of taking turns, and their loops and transformers cut in and out along with them, as do the ambience emitters.

A screen can do more than fade with its mood: `MoodMixer` tells it every frame how far its mood has come, in uniforms it reads on the GPU, and where in the stack of the screens showing it draws, so a mood coming or going only changes uniforms:

| Uniform | What it tells |
| --- | --- |
| `strength` | The eased amount the color filters follow, 0–1. |
| `arrival` | The furthest the fade has come since the mood began showing, 0–1 and linear in time: it rises in step with the fade in and holds while the mood leaves, so whatever plays out along it, like strokes being painted, stays as it was. |
| `stay` | Seconds since the mood arrived in full, 0 until then, counted by the shaders’ `time`: whatever played out along `arrival` goes on along it without a seam for as long as the mood holds, like the strokes drying and being painted again. |
| `presence` | 1 until the mood leaves, then falling linearly to 0, for a way of going of its own, like the strokes drying away into bristle streaks. |

A mood asked back before it is gone picks up where it was instead of playing out anew. Under `?fade=false`, a screen shows nothing or the state it is in as its mood has just arrived, from which it goes on. Whatever a screen moves follows `stay` or TSL’s `time`, both of which stand still with the frozen world and under `?frozen_time`, so captures of the same view match.

To add a screen to a mood, subclass `MoodScreen` in the mood’s folder, build the frame’s color with the screen drawn over it in `draw`, and give the mood an instance as its `screen`; `moodScreens` in `index.ts` picks it up. To look at one without a held orb, `?mood=<id>` casts its mood for the whole session; `?mood=impasto&fade=false&frozen_time=0` shows the Impasto Orb’s vignette as it stands when its mood has arrived, every stroke laid and wet. The `cast_mood` WebMCP tool casts a mood or none at any time, which is how film recipes show one coming and going:

```json
[
  {"time": 0, "position": [-4.87, 4.71, -31.34], "yaw": -150, "pitch": -7.5, "fov": 50},
  {"time": 1, "tools": {"cast_mood": {"mood": "paint"}}},
  {"time": 21, "tools": {"cast_mood": {"mood": null}}},
  {"time": 23, "yaw": -150}
]
```

## Artworks made without AI

Where a fusion is made without AI, the moods of the ingredients that contribute instructions, like a prompt orb’s, stand in for those instructions: `src/lib/rendering/moodArtwork.ts` renders them into the image as they show over the finished frame of the world, every gradient map in full and then every screen, each in the order of its ingredient, on a detached WebGPU renderer of its own that the gallery’s pipelines never see. The image counts as the frame: it goes in as sRGB pixels, its alpha stays as it is, the screens place what they draw by its size, a collage is drawn first and the result is encoded once, and the light tints, which have nothing to light in a picture, are left out (`Mood.drawsIntoArtwork` tells whether anything is left). A screen draws by the `ScreenState` handed to `draw` instead of reading its uniforms directly: the render pipeline hands it `live`, the uniforms and TSL’s `time`, and the artwork `heldScreenState(seconds)`, constants as the mood stands once it has arrived in full and held on for `seconds`.

Those seconds are the mood’s optional `peakTime`, in ms: moods whose screen varies in strength over time name the moment it shows at its strongest, like Blizzard, whose frost reaches farthest at the first swell of its breathing. Without one, the artwork shows the mood as it has just arrived, like `?mood=<id>&fade=false&frozen_time=0` does.

## Room music

The Lobby (`lobby`), the Hallway (`hallway`) and the Antechamber (`antechamber`) play music while the listener is inside, each its loop’s own room of reverberation (`inRoom` of `src/lib/audio/transformers/reverberation.ts`), since a mood’s loop plays past the acoustics of the listener’s room. Their acoustics follow the listener through a doorway at the room’s pace, but the music keeps `roomMusicFade` (`base/RoomMood.ts`): along `easing.quintIn` over 6 s, it stays barely audible for the first 3 s (−78, −48 and −30 dB after each second), so passing through a room on the way elsewhere hardly brings it up, and only then rises to full (−18, −8, 0 dB). It leaves the same way, below −30 dB within 3 s, while the next room’s music only comes up after its first 3 s, and stepping back in picks it up where it was. Every loop that keeps time builds on `base/PulsedAmbience.ts`, which plays the steps of a steady pulse however its scheduling windows fall.

- The Lobby’s slow waltz (`lobby/SlowWaltzAmbience.ts`): a piano with the lid down somewhere under the glass vault at 66 BPM, a bass note on the one and a rolled chord on the two, major sevenths taking turns without going anywhere, and a melody of few notes that mostly sinks, leaving the first half of every other round to the chords alone.
- The Hallway’s elevator bossa (`hallway/ElevatorBossaAmbience.ts`): an electric piano laying ninth chords on a bossa nova’s rhythm at 126 BPM, a bass between root and fifth, a shaker, a rim click and a soft kick, and a vibraphone playing one of two licks over every two bars more often than not, in a small, dry lounge.
- The Antechamber’s daisy steps (`antechamber/DaisyStepsAmbience.ts`): a marimba taking the stairs at 100 BPM, flight after flight up F major pentatonic, mostly two steps up and one back in a skipping rhythm, a low note on the landing and a glockenspiel glinting above it, sometimes straight up, sometimes back down, over two chords held softly.

## Moods ahead of their orbs

The moods of four orbs to come only sound so far, cast over the world by `?mood` and `cast_mood` until their orb, look and frames follow:

- Pachincore (`pachincore/FeverAmbience.ts`): a pachinko machine playing spin after spin to a eurobeat of square waves at 156 BPM in D major pentatonic, its reels ticking and stopping with a bell each, most spins a miss with two sorry notes, some a reach with a siren and a drum roll, and of those some a jackpot with a run up the scale, a trill and balls showering into the tray.
- Millennium (`millennium/SaveRoomAmbience.ts`): a save room of the late nineties, an arpeggio of glassy keys round four chords in A minor at 66 BPM over a held bass and a soft chord, a slow melody sung over every other round, through the soft highs and close hall of a console’s sound chip (`millennium/consoleOutput.ts`).
- Scribble (`scribble/RecorderAmbience.ts`): a child practicing “Ode to Joy” on a school recorder, a little flat and never quite in time, hesitating, covering the wrong hole, breaking into a squeak and starting the bar over, while somebody colors something in with a crayon.
- Supersampling (`supersampling/ConvergeAmbience.ts`): picture after picture rendered sample by sample, each beginning as grain, a hiss and fireflies under a chord whose tones are all a little off, clearing while they glide into pure intervals, until it stands clean with a glint, before the next one on another root.

## Atelier

The Paint Orb (`paint`) casts Tide Lines (`paint/TideLines.ts`). A wet brush lays translucent washes in the corners of the view. Pigment gathers at their rims, and fresh water keeps blooming through them while the mood holds. The middle stays clear. The sound is the Atelier’s brushwork, palette scrapes and taps against the glass jar.

## Impasto

The mood of the Impasto Orb (`impasto`) leaves the world’s colors alone and paints a vignette over the view instead (`impasto/ImpastoScreen.ts`, its strokes in `impasto/vignetteStrokes.ts`). As it comes in, unseen brushes lay strokes of oil paint into the corners one after another, the dark ground first, earth tones over it and a few bright accents last, each behind the wet bead of paint the bristles push ahead. From then on the brushes never rest: every stroke goes matte and dries into bristle streaks from its far end back, and the brush comes back to lay it again over what is left of it, round after round, each stroke at a pace of its own, the broad ones more slowly. As the mood leaves, all of them dry away, the accents first and the ground last. The middle of the view stays clear on every screen from 4:3 to 21:9, which `test/unit/impasto-vignette.test.ts` checks along with the rounds. On an RX 9060 XT, it costs about 1.1 ms a frame at 2160p while it shows and nothing while it doesn’t.

Its own workshop ambience (`impasto/ImpastoAmbience.ts`) pairs palette-knife strokes on linen with stiff bristles and the flex of the steel blade.

## Blizzard

The Frost Orb’s mood (`frost`) turns the world to a winter night: deep blue shadows, cold pale lamps and a gradient map toward ice. Its screen (`frost/Hoarfrost.ts`) frosts the view over like a window pane. As the mood comes in, hoarfrost creeps in out of the corners, farthest there and thinly along the edges. Hair-thin ferns of ice rooted beyond the edges grow in toward the middle, densest toward the corners. Behind them the pane frosts over in a mottled crust grained with rime crystals, which appear one after another as the front reaches them and wash out the view behind. Now and then a facet glints. Snow blows across the view in gusts, slanting down with the wind: the far flakes fine and smeared into streaks, the nearest large and out of focus. While the mood holds, the frost’s front breathes a little. As it leaves, the frost melts back into the corners and the snow dies down. The middle of the view stays clear: nothing of the frost is worked out farther in than it reaches. Everything that takes screen derivatives is worked out outside the screen’s branches, where they are still defined.

Its ambience (`frost/FrostAmbience.ts`) is a blizzard round the walls: a deep roar of wind, two narrow drafts whistling up and down, gusts, the hiss of blown snow, ice crystals tinkling like wind chimes and, far off, the ice of a frozen lake singing as it cracks.

## Christmas Eve

The Christmas Orb’s mood (`christmas`) warms the world like a room lit by candles and fairy lights, its shadows going a deep pine green. Its screen (`christmas/GarlandLights.ts`) hangs boughs of fir into every corner of the view, out of focus as if right in front of the eye: five to a corner, each a stem feathered with needles slanting toward its tip, every corner grown its own way. Fairy lights hang on them, blurred into soft discs that light up one after another as the mood comes in, twinkle while it holds and dim away as it leaves, their glow catching the needles round them. The middle of the view stays clear.

Its ambience (`christmas/ChristmasAmbience.ts`) is Santa’s sleigh circling over the roofs without end. It flies round the listener on a circle whose size, middle and height all wander slowly, so about every 10 s it sweeps close by, now and then right overhead and each lap from another side, then far off again, at most about 55 m, but never out of hearing. It is heard as it was when its sound set out, so it rises in pitch as it comes closer and falls as it leaves. Everything keeps time with the team’s gallop, a stride of about half a second: the sleigh bells of the harness, four of the same size ringing many tones for a while, the high ones the loudest, shaken hard once a stride with a light shake just before and just after. Every 12–26 s, the team touches down for three to five strides, running before it lifts off and floats on again, and only then are its hooves heard: three dull thuds of noise a stride just after the bells, the last the heaviest, striking in full within half a stride of landing and falling silent over the stride it lifts off in. It first touches down 5–9 s after the mood begins. Every sleigh has bells of its own pitch. The air whooshes through it, a band of noise rising as the sleigh comes closer and sinking as it leaves, and it trails a sparkle of magic, tiny bells far above the sleigh bells, a stride behind. Everything rings out in the open night sky, a long, dark reverberation, over the breeze of a still winter night. The flight is laid out in legs of 8 s, each heard along a flyby of its own round the circle, whose whooshes cross over at equal power for half a second. The shakes of both straps of bells are rendered ahead with `ringBuffer` of procedural-audio: the first of each as the loop starts, then one more every scheduling window until there are enough, which keeps each window to a few milliseconds. The sleigh is closest for the first time 3 s after the mood begins, a second after it has come in.
