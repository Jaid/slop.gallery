# wood-materials

One shared Three.js/TSL wood shader for any number of timbers and finishes, from oiled pine boards to French-polished burl, without a pipeline per look

Every look is plain data: a `Timber` and how it was finished. The material reads it from uniforms, so all looks laid the same way share **one compiled shader**. A new timber, or a hundred materials of different finishes, compiles nothing new, and a finish can change live.

## screenshots

![All 38 timbers, each as a flat-sawn board](docs/sheets/every_timber.jxl)

![Boards sawn flat, rift and quarter, herringbone, chevron, basketweave, end-grain blocks and wood that was adzed, rough-sawn and wire-brushed](docs/sheets/layouts_cuts_and_marks.jxl)

## minimal example

```ts
import WoodMaterial, {timbers} from 'wood-materials'

const table = new WoodMaterial({
  timber: timbers.walnut,
  roughness: 0.45,
}, {grain: 'x'})
// Changes the look live. Only uniforms change, so nothing compiles.
table.finish = {
  timber: timbers.burlWalnut,
  roughness: 0.3,
  gloss: 0.9,
}
```

## features

- 38 timbers from holly to ebony, and your own by spreading one
- growth rings, fibers, pores, rays, knots and burl without downloads, UVs or tangents
- boards, herringbone, chevron, basketweave and end-grain blocks that line floors, ceilings and walls
- flat-sawn, rift-sawn and quarter-sawn grain, every piece cut from a log of its own
- marks of the adze, the sawmill, the wire brush and of years of drying and walking
- seeds for a look, a whole world or a single mesh
- fine detail that fades to its average before it could shimmer

## requirements

- WebGPU through `three/webgpu`
- three 0.188

## usage

### timbers

- light: `holly`, `maple`, `birdseyeMaple` (dotted with eyes), `spruce`, `hinoki`, `birch`, `beech`, `pear`, `olive` (wildly streaked), `zebrawood` (striped) and `pine` (knotty)
- golden to brown: `douglasFir`, `larch` (knotty), `oak` (flecked by its rays), `lacewood` (all rays), `iroko`, `chestnut`, `teak`, `ash`, `elm` and `cedar`
- red to purple: `cherry`, `yew`, `redwood`, `padauk`, `amboynaBurl`, `bubinga`, `mahogany`, `sapele` (ribbon-striped), `cocobolo` and `purpleheart`
- dark: `walnut`, `burlWalnut`, `pitchPine`, `rosewood`, `wenge`, `bogOak` and `ebony`

Make your own by spreading one:

```typescript
import type {Timber} from 'wood-materials'

import hsl from 'okhsl'
import {timbers} from 'wood-materials'

const smokedOak = {
  ...timbers.oak,
  title: 'Smoked oak',
  color: timbers.oak.color.with({
    light: hsl.integer(61, 47, 35),
    dark: hsl.integer(58, 48, 24),
  }),
  meander: 3,
} satisfies Timber
```

| Key | What it draws |
| --- | --- |
| `color` | everything the wood is painted with, see [colors](#colors) |
| `growth` | how its growth rings look: `'porous'` with a band of wide vessels every spring, like oak, `'soft'` with crisp, dark autumn lines, like pine, or `'even'`, by default, with fine lines, like walnut |
| `rings`, `meander` | how many growth rings lie on a meter of the log and how far they wander |
| `streaks` | how much runs of years differ in color, up to the wild bands of rosewood and cocobolo |
| `pores` | how strongly open pores stipple the surface |
| `rays` | the glossy flecks of quartersawn oak |
| `knots` | dark eyes the rings swirl round |
| `burl` | clusters of eyes warping the rings |

Rays, knots and burl cost a timber without them nothing, as the shader skips them.

### colors

A `WoodColor` holds everything a wood is painted with. You mix it from three colors, in any form three takes, like a hex number:

```typescript
import {WoodColor} from 'wood-materials'

const color = new WoodColor({
  light: 0x9B_71_3F,
  dark: 0x6E_4A_26,
  ring: 0x44_2A_14,
  variation: 0.2,
})
```

| Key | What it paints |
| --- | --- |
| `light`, `dark` | the soft bands that run along the fibers |
| `ring` | the thin, dark lines between the growth rings, and in deeper shades the knots and the joints between boards or blocks |
| `variation` | how much the pieces cut from the wood differ in tone, 0.1 by default |

It never changes, but mixes other colors from itself:

- `color.with({light})` replaces some of its colors.
- `color.stained(stain)` puts a stain over the wood, which multiplies its colors, so it tints and darkens but never bleaches them.

```typescript
const stainedOak = {
  ...timbers.oak,
  color: timbers.oak.color.stained(0x8A_5A_3C),
}
```

The presets write their colors as whole OkHSL channels with [okhsl](https://npmjs.com/package/okhsl).

### finishes

A finish is a `timber` with a `roughness` and any of these:

| Key | Default | What it does |
| --- | --- | --- |
| `gloss` | `0` | a clear coat, from an oiled surface at 0 to a high French polish at 1 |
| `glossRoughness` | `0.1` | how blurry the clear coat’s own reflections are |
| `relief` | `1` | how deep its pores and rings are cut |
| `brushed` | `0` | how far a wire brush wore the soft wood away between the rings, up to 1 |
| `grime` | `0` | how dark old wax and dust turned the hollows a mask tells of |
| `scale` | `1` | how large the whole grain is drawn, like 0.5 for half as large on a small piece |
| `seed` | `0` | picks another figure from the same timber, see [seeds](#seeds) |

### grain

The second argument tells where the fibers run:

- `grain: 'x' | 'y' | 'z'` runs them along an axis of the mesh. The rings lie round a pith some way off the piece, as in a log, so they arc through it and run on round its edges.
- `grain: 'level'` runs them along whichever of x and z lies in the face, for pieces built along either.
- `grain: 'attribute'`, the default, reads them from the geometry, which lets the parts of one mesh each have a grain of their own, like the legs and the top of a table.
- `boards` and `parquet` lay whole surfaces, see below.

`withWoodGrain` bakes that grain into a geometry. A function tells it for every vertex how many meters it lies along the fibers and how many across them, and a number tells the piece from the others. Bake each piece before you move and merge it:

```typescript
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {BoxGeometry, Mesh} from 'three/webgpu'
import WoodMaterial, {timbers, withWoodGrain} from 'wood-materials'

const seat = withWoodGrain(new BoxGeometry(1.2, 0.05, 0.35), (x, y, z) => [x, z + y * 0.3], 1)
const legs = [-0.5, 0.5].map((offset, index) => {
  // Slanted across the leg, so its four sides show different rings.
  const leg = withWoodGrain(new BoxGeometry(0.06, 0.4, 0.3), (x, y, z) => [y, x * 0.83 + z * 0.57], 2 + index)
  return leg.translate(offset, -0.225, 0)
})
const bench = new Mesh(mergeGeometries([seat, ...legs]), new WoodMaterial({
  timber: timbers.ash,
  roughness: 0.5,
}))
```

It writes them to the vec3 attribute `woodGrain`, in that order, which a geometry of your own can also fill by itself.

### boards

`boards` lays staggered courses by world position, so separate meshes continue each other’s joints and one material can line a whole room.

```typescript
import WoodMaterial, {timbers} from 'wood-materials'

const floor = new WoodMaterial({
  timber: timbers.oak,
  roughness: 0.6,
}, {
  boards: {
    width: 0.19,
    length: [1.5, 2.8], // the shortest and the longest board
  },
})
```

- `angle` is which way the boards run on floors, ceilings and slopes, in radians: along x at 0, by default, along z at π/2 and diagonally at π/4.
- `walls` tells how they lie on upright faces, whichever way those face: `'level'`, by default, or `'upright'`.
- `length: [Infinity, Infinity]` runs them unbroken, like a wall’s lining from floor to ceiling.
- `bevel` is how wide their worn edges are, 0.003 by default, and `seam` is half the width of the dark joint between them, 0.0016 by default.
- `seed` lays them differently, for surfaces that share a layout, a whole number, 0 by default.

### parquet

`parquet` lays blocks the same way, in a `pattern`: `'herringbone'`, `'chevron'`, `'basketweave'` or `'blocks'`, a running bond.

```typescript
const hall = new WoodMaterial({
  timber: timbers.walnut,
  roughness: 0.4,
}, {
  parquet: {
    pattern: 'herringbone',
    width: 0.07,
    length: 0.42,
    angle: Math.PI / 4,
    origin: [4, -2],
  },
})
```

- `origin` is where the pattern starts, in world x and z, like the middle of the room.
- Herringbone and basketweave only close if a block is as long as a whole number of them is wide, so they round `length` to that.
- `bevel`, `seam` and `seed` work as for boards, but the joints are finer by default: 0.0022 and 0.0008.

### sawing

`sawn` tells how boards and blocks were cut from their logs:

| `sawn` | Figure |
| --- | --- |
| `'flat'`, the default | the rings nest into arches, called cathedrals |
| `'rift'` | nearly straight lines |
| `'quarter'` | straight lines, and all of the timber’s rays |
| `'end'`, parquet only | blocks stood on end, whose rings show as arcs, like an old workshop’s floor |

Wood that isn’t laid, like furniture, is sawn `'quarter'` if its timber has strong `rays` to show and `'flat'` otherwise.

### marks

`marks` leaves what a tool or the years did to the wood, on any grain, boards or parquet:

- `adzeMarks({depth, length, width})`: the scoops of hewn timber
- `sawMarks({depth, radius, spacing})`: the arcs of a circular saw on rough-sawn boards
- `dryingChecks({chance, width})`: cracks along the fibers
- `scuffs({wear})`: the scuffs, polish and dirt of a floor that was walked on for years
- `layerMarks(...marks)`: several of them at once

```typescript
import WoodMaterial, {adzeMarks, dryingChecks, layerMarks, timbers} from 'wood-materials'

const hewn = layerMarks(adzeMarks(), dryingChecks({chance: 0.45}))
const finish = {
  timber: timbers.elm,
  roughness: 0.6,
}
const beam = new WoodMaterial(finish, {
  grain: 'x',
  marks: hewn,
})
const post = new WoodMaterial(finish, {
  grain: 'y',
  marks: hewn,
})
```

Marks compile into a shader of their own, which every material with the same marks shares. Make them once, like `hewn`, and hand them to all of those materials: calling `adzeMarks()` again makes new marks and another shader. Wood without marks never pays for them.

`scuffs` takes its `wear` as a number or as a node, so a floor can be worn along the path everyone takes:

```typescript
import {positionWorld} from 'three/tsl'

const path = scuffs({wear: positionWorld.z.abs().smoothstep(0.3, 1.5).oneMinus()})
```

Marks of your own are a function from a point of the `WoodFace` to its `relief` in meters, its `shade` and, if it changes that, its `roughness`, all as TSL nodes. `place` tells where the point lies on the whole floor, for marks that run on over the joints.

### seeds

Three whole numbers pick a wood’s figure, its knots, burl and marks and the tone of every piece. They add up and are 0 by default:

- a finish’s `seed`, for one look
- `setEnvironmentSeed(seed)`, for every wood on the page, like the seed a game’s world is built from
- a mesh’s `userData.woodSeed`, for meshes that share a material

```typescript
import {setEnvironmentSeed} from 'wood-materials'

setEnvironmentSeed(worldSeed)
benches.forEach((bench, index) => {
  bench.userData.woodSeed = index
})
```

None of them compiles anything or splits a material. The `seed` of a layout is another matter: it lays the boards and blocks themselves differently.

## advanced usage

### surroundings

- `environment` is what the wood reflects instead of the scene’s environment. The material borrows it and never disposes it. `environmentIntensity` is how strongly, 1 by default. The strength of the scene’s environment is the scene’s own `environmentIntensity`.
- `glow` is light it gets from its surroundings beyond the scene’s lights, as linear RGB factors, which it scatters back in its own color.

### graphs of your own

`createWoodGraph(grain, mask, {marks, normal})` builds the wood’s nodes from any grain, like attributes of your own. The optional `mask` tells what the geometry knows about a point: how deep in a hollow it lies (`hollow`), how much light reaches it (`shade`), how much rougher it is (`roughness`) and relief like carving (`relief`). The third argument takes `marks` and the view-space `normal` that relief tilts. Build the graph once and hand it to every material that shares it. A material takes either a `graph` or `marks`, as a graph already holds its marks.

```typescript
import {attribute} from 'three/tsl'
import WoodMaterial, {attributeGrain, createWoodGraph} from 'wood-materials'

const carved = createWoodGraph(attributeGrain(), {
  hollow: attribute<'float'>('cavity', 'float'),
})
const frame = new WoodMaterial({
  ...finish,
  grime: 0.5,
}, {graph: carved})
```

The nodes in `material.graph`, like `color`, `roughness`, `rings`, `pores`, `knot` and the `joint` of boards and parquet, are there to build on too. Assign the same node objects to every instance of a subclass.

### other materials

A material of any class can run the wood’s graphs, like a floor that mirrors its room. It only has to hold the uniforms as `wood`:

```typescript
import type {ParquetLayout, WoodFinish} from 'wood-materials'

import {woodGraph, WoodUniforms} from 'wood-materials'

class MirroringParquet extends MirrorMaterial {
  readonly wood = new WoodUniforms

  constructor(layout: ParquetLayout, finish: WoodFinish) {
    super()
    const graph = woodGraph('parquet')
    this.wood.setParquet(layout)
    this.wood.setFinish(finish)
    this.colorNode = graph.color
    this.roughnessNode = graph.roughness
    this.normalNode = graph.normal
  }
}
```

### loading

Woods look their rings, fibers and figure up in three small textures, which a worker makes in about a third of a second as soon as the first wood is created. Until then they wear plain colors.

`loadWood()` starts that earlier and resolves once the textures are there, like for a loading screen or before taking a picture:

```typescript
import {loadWood} from 'wood-materials'

await loadWood()
```

Nothing is downloaded. Where no worker starts, the page makes them itself.

## architecture

Three compiles one pipeline per distinct shader. These split them:

- where the grain comes from: the attribute, an axis of the mesh, boards, parquet or a graph of your own
- the marks
- what three itself varies per object, like lighting, shadow receiving, instancing and `side`
- anything that replaces one of the material’s nodes

Everything else is a uniform: timbers, finishes, axes, layouts, patterns, cuts and seeds. They live in objects, as three tells materials apart by whether their numbers are 0. The shader skips what a wood doesn’t use in branches on those uniforms, which every pixel of a draw takes alike.

## development

The readme is made from `docs/tldw` by [tldw](https://github.com/Jaid/tldw), so edit it there and run `bun run readme`.

`bun run render:sheets` draws the sample sheets above with the package itself, which needs `cjxl` and a browser with WebGPU. Set `BROWSER` to pick one.

### setting up

```sh
git clone git@github.com:Jaid/slop.gallery.git
cd slop.gallery/packages/wood-materials
bun install
```

### testing

```sh
bun run test
```

## license

[MIT License](https://github.com/Jaid/slop.gallery/raw/HEAD/packages/wood-materials/license.txt)<br>
Copyright © 2026, Jaid \<jaid.jsx@gmail.com> (https://github.com/jaid)

<!--
readme generated with tldw v10.1.0 from ./docs/tldw
github.com/Jaid/tldw
-->
