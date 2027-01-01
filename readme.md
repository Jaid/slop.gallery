# Slop Gallery

generative AI playground embedded in a fun 3D game

<center>
<a href="https://slop.gallery">
<img src=assets/icon.svg height=256>
</a>

[slop.gallery](https://slop.gallery) | [canary](https://canary.slop.gallery) | [source](https://github.com/Jaid/slop.gallery)
</center>

## development

### concepts

The game bundle contains several worlds, located in src/worlds/*

Each world defines one or multiple rooms that are then glued together to a cohesive environment. A world also defines clearing backgrounds (skyboxes), global lighting and room culling rules

#### for players

##### Gallery

main world and the only one meant to be played in

Drop or paste an image or video to turn it into a portrait. For videos, the gallery keeps the first frame your browser can decode and frames it just like an imported image. Dropping files while paused adds them to the collection.

Try the Sienna’s wall finishes with `?room=sienna&seed=0&sienna_wall=cordoba`. The room and its vestibule share the finish. Add `&portraits=0` to see the walls bare, or use `?spawn=sienna-overview&sienna_wall=aviary` to see the paintings from above.

| `sienna_wall` | Finish |
| --- | --- |
| `fold` (default) | The original damask with its half-drop folded down to one whole motif and two neighboring leaves. Keeps the pattern visible across the room. |
| `brocade` | Raised gold thread on madder silk with a fine cord around each pomegranate. |
| `cordoba` | Embossed, gilded leather with open pomegranates, acanthus and a studded edge. |
| `aviary` | Bookmatched peacocks and the Isfahan carpet’s roses inlaid in stained wood. |
| `pelagic` | A window into deep water. Move sideways to see the jellyfish drift behind the sea fans. |
| `original` | The old paper for comparison. The Sandbox’s Cell and Studio still use this damask. |

#### for developers, agents and scripts

##### Sandbox

##### Cell variant

a simple wooden one-room house with a nice moody/spooky/comfy atmosphere and a large amount of roof openings that let moonlight rays in and reveal a high-quality night sky shader

##### Studio variant

a fully dynamically generated room that supports a large variety of customization options

This is useful to experiment with and review different combinations of lighting, materials and visual effects. It should also be used for creating media with scripts/{snap,film}.ts whenever nothing from Cell or Gallery is needed

Another intended use is quickly testing new objects and materials on a large variety of environments and conditions. For example, after a new portrait frame mesh + material was designed and is now supposed to be human-reviewed, a movie of the frame can be recorded in Studio with a camera that orbits around it while cycling through like 20 different Studio seeds

Live customization is done by optionally picking a seed for the room’s base preset and then refining the scene with WebMCP tool calls

###### customized room

The set_world_tuning WebMCP tool can be used to override the current Studio room’s traits

Example for capturing a custom portrait in a custom Studio:

```TypeScript
import snap from './scripts/snap.ts'

const call = new Proxy({}, {
  get: (_, name) => input => ({name, input})
})

await snap({
  room: 'studio',
  development: true // set_world_tuning only takes effect with ?development
}, [
  call.add_portrait({
    image: 'https://pbs.twimg.com/media/HWO9FDjaIAAfhDz?format=jpg&name=orig',
    target: {wall_id: 'studio-north', position: {x: 0, y: 2}}, // from the wall’s middle; the Studio hangs nothing of its own
    frame: 'kumiko',
    canvas_material: 'isogilt'
  }),
  call.set_world_tuning({values: {studio: {
    lightColor: {saturation: 0, lightness: 100}, // OkHSL, any of hue, saturation and lightness left out at 0, 100 and 50
    lightStrength: 1,
    lightShafts: 0.05,
    primaryLampStrength: 15,
    secondaryLampStrength: 10,
    secondaryLampColor: {hue: 177, saturation: 20},
    secondaryLampDecay: 2,
    ambient: 0.31,
    hemisphere: 1,
    walls: 'clawds',
    floor: 'sienna',
    mirror: 0.2,
    mirrorBlur: 8
  }}})
])
```

### examples

#### simple photo

This is the simplest way of taking a photo. It will capture the Three canvas and save it to out/snap/*.jxl where the stem is the first unoccupied integer, starting with 1.

```TypeScript
import snap from './scripts/snap.ts'

await snap('lobby-overview') // a camera bookmark: src/rooms/*/cameras.ts files contain presets for camera position, angle and field of view
```

#### cinematic render

To showcase a scene in the best possible way with no respect to performance, you can snap a 7680×4320 canvas and save in 3840×2160 using high-quality downscaling (linear-light lanczos from ImageMagick).

```TypeScript
import snap from './scripts/snap.ts'

await snap({
  bookmark: 'lodge-gathering',
  graphics: 'cinematic',
  scale: 2
})
```

#### wireframe

This is useful to show off triangle density of different areas of the world. It renders nothing but white polygon edges on a black background.

```TypeScript
import snap from './scripts/snap.ts'

await snap({
  position: '5.146,-3.788,-43.6',
  angle: '146,-0.66',
  fov: 70,
  height: 4320,
  wireframe: JSON.stringify({
    direction: 'out',
    seam_intensity: 0,
    glow_duration: 0,
    line_width: 1
  })
})
```

#### red wireframe with the alchemy machine in green

```TypeScript
import snap from './scripts/snap.ts'

await snap({
  position: '-12.665,1.766,-18.93',
  angle: '155,-9.37',
  fov: 80,
  height: 4320,
  wireframe: JSON.stringify({
    direction: 'out',
    seam_intensity: 0,
    glow_duration: 0,
    line_width: 1,
    highlight: 'alchemy-machine/{alchemy-machine,alchemy-cannon}',
    color: '#f00',
    highlight_color: '#0f0'
  })
})
```

#### Rapier colliders

The cyan outlines show where objects collide with the alchemy machine in the Forge. Edges behind its housing stay faintly visible, so you can see how the colliders fit the model.

```TypeScript
import snap from './scripts/snap.ts'

await snap({
  bookmark: 'forge-alchemy_table',
  world_reach: 'room',
  show_colliders: 'alchemy-machine', // true shows every enabled collider
  line_width: 150 // 1.5 px at 1920×1080
})
```

Open `?show_colliders=alchemy-machine` for the same selection in the gallery. In a film, the WebMCP keyframe `{time: 2, tools: {show_colliders: {object: false}}}` hides the outlines two seconds into the shot.

#### portrait

```TypeScript
import snap from './scripts/snap.ts'

const call = new Proxy({}, {
  get: (_, name) => input => ({name, input})
})

await snap({
  room: 'studio', // the Sandbox’s Studio: four walls under a skylit ceiling, which load in a moment and hang nothing of their own, the north-western corner at 0,0,0, the floor spreading toward +x and +z
  position: '4,2,4',
  angle: '0,-3',
  fov: 40
}, [
  call.add_portrait({
    image: 'https://github.com/Jaid/slop.gallery/raw/HEAD/src/portfolios/slop_gallery/artworks/sloperator/image.jxl',
    target: {wall_id: 'studio-north', position: {x: 0, y: 2}}, // the wall’s middle, 4 m east of the corner in the default Studio
    title: 'Slop of Man'
  })
])
```

#### custom portraits

```TypeScript
import snap from './scripts/snap.ts'

const call = new Proxy({}, {
  get: (_, name) => input => ({name, input})
})

await snap({
  room: 'studio',
  position: '4,2,7',
  angle: '-13,-5',
  fov: 40,
  height: 4320
}, [
  call.add_portrait({
    image: 'https://img.youtube.com/vi/MQeJYEN_lrg/maxresdefault.jpg',
    target: {wall_id: 'studio-north', position: {x: -1, y: 2}},
    title: 'This DIY Datacenter is NUTS',
    frame: 'neon',
    canvas_material: 'rag'
  }),
  call.add_portrait({
    image: 'https://github.com/jaid/slop.gallery/raw/HEAD/assets/icon.svg',
    target: {wall_id: 'studio-north', position: {x: 3, y: 2}},
    title: 'Slop Gallery',
    frame: 'orbit',
    canvas_material: 'linen'
  }),
  call.add_portrait({
    image: 'https://github.com/jaid.png',
    target: {wall_id: 'studio-north', position: {x: 1, y: 2}},
    title: 'Jaid',
    frame: 'kumiko',
    canvas_material: 'isogilt'
  }),
  call.add_portrait({
    image: 'https://gstatic.com/webp/gallery/3.webp',
    target: {wall_id: 'studio-east', position: {x: -2.5, y: 2}},
    title: 'Winter walk',
    frame: 'stag',
    canvas_material: 'wax'
  })
])
```

#### wall of all frames

[`snapFrames.ts`](../../../scripts/snapFrames.ts) photographs every frame on the north wall of the seed 0 Studio in eight columns, with the square avatar in each frame and its ID below it. Read left to right: frames used by rooms come first, followed by Orb-only frames and then frames used by neither. Each group is alphabetical by frame ID. The photo is 8192 pixels tall and fits the outer frames with 64 pixels of padding on either side. Run it from the repository root after `bun run build`. The photo is saved in `out/snap/`.

```sh
bun scripts/snapFrames.ts
```

#### film formats

`film.ts`, `filmRing.ts`, `filmInhalation.ts`, `filmTrail.ts`, `renderFrame.ts` and `renderFusion.ts` choose the format from `--output-file`. `renderKnot.ts` names the files in an inspection set itself – use `--format jxl|avif|webm` to override the format of the selected films.

| Format | Picture | Transparency | Recorded sound |
| --- | --- | --- | --- |
| `.jxl` | Looping lossless JPEG XL, effort 6 | Preserved | Separate `.opus` |
| `.avif` | Looping lossy AVIF, CRF 40 and preset 3 | Preserved | Separate `.opus` |
| `.webm` | AV1 video, CRF 30 and preset 5 | Composited over black | Opus in WebM |

Use `--audio true` or a volume from 1 to 100 to record the game in `film.ts` and `renderFrame.ts`. Fusion films record it by default. Inhalation films play the chosen design’s score and trail films play the whirl and release. Use `--audio false` to mute them. Rings and knot inspections are silent.

For AVIF and WebM, use even dimensions of at least 32 pixels. `--crf` controls quality (lower is better), `--preset` controls encoding speed, `--keyframe-interval` limits the distance between keyframes and `--fast-decode` trades compression for playback speed. None of these change JPEG XL. The scripts use FFmpeg with SVT-AV1, libaom for AVIF alpha and libopus for sound. Install `cjxl` for JPEG XL.

#### portal rings

[`snapRing.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/snapRing.ts) photographs a single [ring](https://github.com/Jaid/slop.gallery/blob/HEAD/src/portal_rings/readme.md) around the blue and gold portal, without ingredients or a room. It writes a transparent 2160×2160 lossless JPEG XL to `out/ring/`. It uses headless Chrome with WebGPU (`BROWSER` to choose the executable) and `cjxl`, without a gallery build.

```sh
bun scripts/snapRing.ts sombrero --lifetime 0.5 --radius 2
bun scripts/snapRing.ts cullinan --portal-opacity 0 --strength 2 --scale 4
bun scripts/snapRing.ts eclipse --lifetime 0.4s --radius 2.25 --output-file out/eclipse.jxl
```

`--lifetime` is the fraction of the ring’s life elapsed (default 0.5), from 0 at emission to 1 when it has faded away. Append `s` for seconds instead. `--radius` sets the ring’s size independently in portal radii (default 2, 1 on the rim).

`--size` sets the output side length for both `snapRing.ts` and `filmRing.ts`. `--scale` controls the internal render resolution without changing the output dimensions. The default is `2`: a 2160×2160 export renders at 4320×4320. Use `1` for native resolution, `0.5` for a faster preview or `4` for more supersampling. Each internal side must fit within 16 384 pixels and the GPU’s texture limit.

`--portal-opacity` fades the portal and its halo from 1 (default) to 0 for the ring alone. `--strength` controls the ring’s brightness independently (default 1, 0 for no ring). Use `--help` for the ring IDs or `none` for the portal alone.

```TypeScript
import snapRing from './scripts/snapRing.ts'

await snapRing({ring: 'sombrero', lifetime: 0.5, radius: 2, 'portal-opacity': 0.25, strength: 1.5})
```

[`filmRing.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/filmRing.ts) films one whole ring with the same `--portal-opacity` and `--strength` controls. The camera stays put, far enough back to fit even a spring’s widest swing. By default it writes a transparent 2160×2160 animated JPEG XL at 60 fps to `out/ring/<ring-id>-<timestamp>.animated.jxl`. Use `--size` to change the side length, `--fps` for the frame rate and `--output-file` to choose another format. AVIF keeps the transparent background. WebM shows the glow over black.

```sh
bun scripts/filmRing.ts sombrero --start-radius 1 --end-radius 2.5 --easing smooth --duration 0.6 --portal-opacity 0 --strength 2
bun scripts/filmRing.ts contact --start-radius 0 --end-radius 3 --easing spring --elasticness 0.25 --output-file out/contact.avif
bun scripts/filmRing.ts prism --start-radius 2 --end-radius 0 --easing superellipse --superellipse=-1 --lifetime 2s --size 1080 --scale 1.5 --output-file out/prism.webm
```

`--lifetime` sets the film’s length, as a multiple of the design’s life (default 1) or in seconds with an `s` suffix. `--duration` is how many seconds the ring takes to travel, by default its whole life. `--start-radius` and `--end-radius` are in portal radii, 0 at the center and 1 on the rim. By default the ring leaves the rim and travels its own distance. Give it equal radii to animate in place.

`--easing` uses the fusion editor’s curves. Most rings `coast` by default, covering 95% of the distance in the travel time and creeping on afterward. Shockwave defaults to `linear` and keeps going where other rings stop. `superellipse` takes `--superellipse` (−4 to 4, default 1). `pop`, `smooth`, `spring` and `bounce` take `--elasticness` (0–1, default 0.1) for how far they overshoot or bounce back.

```TypeScript
import filmRing from './scripts/filmRing.ts'

await filmRing({ring: 'sombrero', 'start-radius': 1, 'end-radius': 2.5, easing: 'smooth', duration: 0.6, 'portal-opacity': 0, strength: 2})
```

#### inhalations

[`snapInhalation.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/snapInhalation.ts) and [`filmInhalation.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/filmInhalation.ts) capture a single [inhalation](https://github.com/Jaid/slop.gallery/blob/HEAD/src/inhalations/readme.md) as it feeds the blue and gold ember. The camera stays put from the burst until the first ingredient’s introduction. No room, ingredients, sparks or shockwave appear. Like the ring scripts, they use headless Chrome with WebGPU and need no gallery build.

```sh
bun scripts/snapInhalation.ts shatter --lifetime 0.35
bun scripts/snapInhalation.ts wellspring --lifetime 0.56s --portal-opacity 0 --strength 2 --scale 3
bun scripts/filmInhalation.ts twister --output-file out/twister.webm
bun scripts/filmInhalation.ts astrolabe --ingredients 3 --portal-opacity 0 --audio false --output-file out/astrolabe.avif
bun scripts/filmInhalation.ts shatter --lifetime 2s --size 1080 --fps 30
```

Both write transparent lossless JPEG XLs to `out/inhalation/` by default, at 2160×2160 with 2× supersampling. `--size` sets the output side length and `--scale` the internal resolution multiplier. `--portal-opacity` fades the ember and its halo from 1 to 0 without changing the flow. `--strength` scales the stream’s light independently (default 1). Use `--help` to list the designs.

For a **snapshot**, `--lifetime` is the fraction elapsed, from 0 to 1. The default 0.5 catches the instant the ember snaps open. Try 0.42 for the whole design hanging in the room right before it falls in or 0.73 for what it leaves behind. Append `s` for seconds since the burst.

For a **film**, `--lifetime` stretches the whole inhalation and its score by a factor (default 1) or to a duration in seconds with an `s` suffix, rounded to the nearest frame. The default is 80 frames at 60 fps. For either script, `--ingredients 3` selects the longer two-second rhythm (120 frames at 60 fps) instead of the one pulse shared by two and four ingredients.

Use `--output-file` to choose another film format. Animated JPEG XL and AVIF keep transparency and get the inhalation’s stereo score in a separate `.opus` file. WebM shows the effect over black with the score inside. Use `--audio false` for silence or `--audio 50` for half volume.

```TypeScript
import filmInhalation from './scripts/filmInhalation.ts'
import snapInhalation from './scripts/snapInhalation.ts'

await snapInhalation({inhalation: 'starfall', lifetime: 0.42, 'portal-opacity': 0.25})
await filmInhalation({inhalation: 'shatter', scale: 1.5, audio: false, 'output-file': 'out/shatter.avif'})
```

#### fusion trails

[`snapTrail.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/snapTrail.ts) and [`filmTrail.ts`](https://github.com/Jaid/slop.gallery/blob/HEAD/scripts/filmTrail.ts) capture `gossamer`, `flint`, `galaxy`, `solstice`, `solaris`, `kamuro`, `cestum`, `ikat`, `aurora`, `helix`, `organza`, `hyperloop`, `swift` or `geminid` as the portal whirls a work and a glass orb around it and the landing beat knocks them off their circle. Only the trails and the blue and gold portal show. The camera stays put from the ignition until the last marks fade.

```sh
bun scripts/snapTrail.ts solstice --lifetime 0.56
bun scripts/snapTrail.ts flint --source work --portal-opacity 0 --strength 2 --scale 3
bun scripts/filmTrail.ts gossamer --output-file out/gossamer.webm
bun scripts/filmTrail.ts cestum --source orb --portal-opacity 0 --audio false --output-file out/cestum.avif
bun scripts/filmTrail.ts galaxy --lifetime 3s --size 1080 --fps 30
```

`--source both` (default) draws both wakes. Use `work` for the one bent by the room as it was laid down or `orb` for the one drawn over that distortion. Isolating a wake keeps its original path, start time and pattern. `--ingredients 2|3|4` selects the fusion’s timing, not the number of trails. `--portal-opacity 0` removes the portal and its halo. `--strength` scales the trails’ brightness independently (default 1).

For a **snapshot**, `--lifetime` is the fraction elapsed (default 0.5) or seconds since ignition with an `s` suffix. For a **film**, it’s a duration multiplier (default 1) or the duration in seconds with an `s` suffix. At the default 60 fps the trails set off after 5 frames, as the tethers start to pull the ingredients along, leave the circle on the landing beat at frame 80, grow until frame 138 and dissolve in place over another 30.

Both scripts default to transparent lossless JPEG XLs in `out/trail/`, with `--size 2160` and `--scale 2`. Use `--output-file` to choose another film format. WebM shows the glow over black with the fusion’s whirl and release in stereo. Animated JPEG XL and AVIF keep transparency and get the sound in a separate `.opus` file. `--audio false` mutes it and `--audio 50` halves the volume.

```TypeScript
import filmTrail from './scripts/filmTrail.ts'
import snapTrail from './scripts/snapTrail.ts'

await snapTrail({trail: 'cestum', lifetime: '1s', 'portal-opacity': 0.25})
await filmTrail({trail: 'solstice', source: 'orb', 'portal-opacity': 0, audio: false})
```

#### portrait slots

`show_portrait_slots` outlines each slot for a default work, showing its frame and placard in the color of its aspect ratio: 9:16, 3:4, 1:1, 4:3 or 16:9. Behind a hung work, a slot keeps only a fifth of its opacity. `room: 'cell'` opens the Sandbox, the world of the Cell.

```TypeScript
import snap from './scripts/snap.ts'

await snap({
  room: 'cell',
  position: '-3,2,-4',
  angle: '-155,-3',
  fov: 70,
  show_portrait_slots: true,
  portraits: 0
})
```

#### length measurement

```TypeScript
import snap from './scripts/snap.ts'

const call = new Proxy({}, {
  get: (_, name) => input => ({name, input})
})

await snap({
  position: '3.8,2.6,-27',
  angle: '-50,-46',
  fov: 90,
  portraits: 0,
  'text-overlays': true // Specifies to capture the page rather than the canvas because this is where the text overlays come from
}, [
  call.add_drawing({type: 'line', from: [3.5149, 0, -31.8], to: [3.5149, 0, -28]}),
  call.add_drawing({type: 'line', from: [3.4649, 0, -31.8], to: [3.5649, 0, -31.8]}),
  call.add_drawing({type: 'line', from: [3.4649, 0, -28], to: [3.5649, 0, -28]}),
  call.add_drawing({type: 'line', from: [7.728, 0, -27.6], to: [7.728, 1.2, -27.6]}),
  call.add_drawing({type: 'line', from: [7.728, 0, -27.65], to: [7.728, 0, -27.55]}),
  call.add_drawing({type: 'line', from: [7.728, 1.2, -27.65], to: [7.728, 1.2, -27.55]}),
  call.add_text_overlay({text: '380 cm', anchor: 7, position: {x: 3.5149, y: 0, z: -29.9}}),
  call.add_text_overlay({text: '120 cm', anchor: 9, position: {x: 7.728, y: 0.6, z: -27.6}})
])
```

#### simple film

This is the simplest way of filming. It flies the camera along the keyframes given as the second argument and saves the film as a looping animated AVIF.

```TypeScript
import film from './scripts/film.ts'

await film({
  'output-file': 'out/film/fountain.avif'
}, [
  {time: 4, orbit: {from: [0, 3.4, -6], focus: [0, 1.2, -12]}} // one full counterclockwise turn around the Lobby’s fountain in 4 seconds
])
```

#### sculpture film

```TypeScript
import film from './scripts/film.ts'

const sculpture = [14, 2.1, -26.4]
const left = [10.5, 2, -20.34]
const right = [17.5, 2, -20.34]

await film({
  width: 1080,
  height: 1080,
  world_reach: 'room', // mount only the Salon, the camera never sees out of it
  'output-file': 'temp/sculpture.avif'
}, [ 
  {time: 6, orbit: {from: left, to: right, focus: sculpture}, tween: 'easeInOutSine', fov: 38},
  {time: 12, orbit: {from: right, to: left, focus: sculpture}, tween: 'easeInOutSine'}
])
```

#### seed cycling

```TypeScript
import film from './scripts/film.ts'

const fire = [-25, -4.04, -30.8]
const left = [-27.15, -2.54, -38.83]
const right = [-22.85, -2.54, -38.83]

await film({
  seed: '{0..7}', // minimatch pattern
  room: 'lodge',
  duration: 1.5, // seconds per clip, here 8 × 1.5 = 12 seconds in total
  crossfade: 0.4, // seconds each seed fades into the next, the last one back into the first
  'output-file': 'out/film/lodge-fire-seeds.avif'
}, [
  {time: 6, orbit: {from: left, to: right, focus: fire}, tween: 'easeInOutSine'},
  {time: 12, orbit: {from: right, to: left, focus: fire}, tween: 'easeInOutSine'}
])
```

#### switching the build in one movie

The target field can be an array of build folders. Each will be active for the specified clip duration and then continue filming keyframes defined in the recipe (the second `film()` argument). This is useful to have smooth camera motion through the world while showing off changes – in this example case a hatchet with its size doubled.

```TypeScript
import {Lang, parse} from '@ast-grep/napi'

import film from './scripts/film.ts'

await Bun.$`bun run build`
await using worktree = {
  folder: 'temp/worktree/hatchet',
  async [Symbol.asyncDispose]() { // Removes the worktree once the script ends, also after an error
    await Bun.$`git worktree remove --force ${this.folder}`
  }
}
await Bun.$`git worktree add --detach ${worktree.folder}`
const file = worktree.folder + '/src/lib/gallery/curios/hatchet/Hatchet.ts'
const code = await Bun.file(file).text()
const ast = parse(Lang.TypeScript, code).root()
const geometries = ast.findAll({rule: {pattern: {context: '({geometry: $GEOMETRY})', selector: 'pair'}}}).map(pair => pair.getMatch('GEOMETRY')) // the geometries of the hatchet’s head and haft
await Bun.write(file, ast.commitEdits(geometries.map(geometry => geometry.replace(`${geometry.text()}.scale(2, 2, 2)`)))) // scales both 2×
await Bun.$`bun install && bun run build`.cwd(worktree.folder)

const builds = ['dist', worktree.folder + '/dist']
const wide = {yaw: 180, pitch: -6, fov: 45}
const close = {yaw: 161.7, pitch: -9.5, fov: 32} // aimed at the hatchet

await film({
  target: [...builds, ...builds], // one clip per build in this order: dist, big, dist, big
  room: 'lodge',
  world_reach: 'room',
  duration: [2, 3, 2, 3], // seconds of each clip, so the zoom in (4–5 seconds) and out (9–10 seconds) both happen with the big hatchet
  scale: 2,
  'output-file': 'out/film/large_hatchet.avif'
}, [
  {time: 0, position: [-25.8, -3.66, -33.62], ...wide},
  {time: 4, ...wide},
  {time: 5, ...close, tween: 'easeInOutSine'},
  {time: 9, ...close},
  {time: 10, ...wide, tween: 'easeInOutSine'}
])
```

#### hanging a portrait

Keyframes can run the app’s WebMCP tools at their time, here `add_portrait` a second in.

```TypeScript
import film from './scripts/film.ts'

await film({
  room: 'studio', // empty walls to begin with
  width: 720,
  height: 720,
  scale: 2, // render at twice the size and scale down, for smoother edges
  duration: 4, // seconds, longer than the keyframes, which end at 1 s
  crossfade: 0.2, // seconds the end fades back into the empty wall at the beginning, so the film loops
  'output-file': 'out/film/hanging.avif'
}, [
  {time: 0, position: [6, 2, 2], yaw: 40, pitch: -5, fov: 55}, // 2 m off the wall and 2 m to the right of where the portrait hangs, at its height
  {time: 1, tools: {add_portrait: {
    image: 'https://github.com/jaid.png',
    target: {wall_id: 'studio-north', position: {x: 0, y: 2}},
    title: 'Jaid',
    frame: 'kumiko',
    canvas_material: 'isogilt',
    hanging_animation: true // fly onto the wall like a work the player hangs instead of appearing there
  }}}
])
```

#### fusion film

21.5 seconds AV1 + Opus to out/fusion/*.webm

```TypeScript
import renderFusion from './scripts/renderFusion.ts'

// by default a Spook Orb thrown into the first work of the Banquet, in cinematic graphics with sound, 21.5 s as an AV1 WebM
await renderFusion({
  width: 1080,
  height: 1080,
  scale: 2, // renders at 2160×2160 and downsamples each frame, for smoother edges
  emphasis: 'result' // ends looking straight at the result where it lands, which a quick low-resolution probe render finds first
})
```

### triangle budget

Some elements have a fixed budget for polygons, usually a power of two

Whenever a budget is mentioned, the Cinematic budget is 64× this amount. So if you create a new object of a kind with a known budget and conditional branching in the mesh generation logic is practical (→ doesn’t constraint the design potential or increase code complexity too much), you can utilize this extra room to achieve the shape you intended your creation to have when (nearly) unconstrained

Triangle density should not affect physics though, so make sure all graphics quality modes share the same Rapier mesh

kind | budget
--- | ---
Banquet dish | 2048
frame | 8192
Exhibition figure | 16384
Salon sculpture | 32768
Lobby fountain | 32768
Moonfall planet | 32768

### setting up

```sh
git clone git@github.com:Jaid/slop.gallery.git
cd slop.gallery
bun install
```

### linting

```sh
bun run lint
```

### type checking

```sh
bun run typecheck
```

### testing

```sh
bun run test
```

## license

[MIT License](https://github.com/Jaid/slop.gallery/raw/HEAD/license.txt)<br>
Copyright © 2026, Jaid \<jaid.jsx@gmail.com> (https://github.com/jaid)

<!--
readme generated with tldw v10.1.0 from ./docs/tldw
github.com/Jaid/tldw
-->
