# wood-materials

One physically based Three.js/TSL wood for any number of looks, from knotty pine boards to French-polished burl walnut. Every look is a plain `WoodFinish` object, a `Timber` and how it was finished, which the material reads from uniforms, so all of them share **one shader graph and one compiled pipeline** per way the grain is laid out: a new timber, or a hundred materials of different finishes, compiles nothing new, and a finish can change live.

```typescript
import WoodMaterial, {timbers} from 'wood-materials'

const table = new WoodMaterial({timber: timbers.walnut, roughness: 0.45})
const bench = new WoodMaterial({timber: timbers.teak, roughness: 0.35, gloss: 0.2}, {grain: 'x'})

table.finish = {timber: timbers.burlWalnut, roughness: 0.3, gloss: 0.9} // only uniforms change
```

It needs WebGPU (`three/webgpu`) and no textures, UVs or tangents. Fine rings and pores fade to their average before they could shimmer.

## Timbers

- light: `holly`, `maple`, `birdseyeMaple` (dotted with eyes), `spruce`, `hinoki`, `birch`, `beech`, `pear`, `olive` (wildly streaked), `zebrawood` (striped) and `pine` (knotty)
- golden to brown: `douglasFir`, `larch` (knotty), `oak` (quartersawn, with rays), `lacewood` (all rays), `iroko`, `chestnut`, `teak`, `ash`, `elm` and `cedar`
- red to purple: `cherry`, `yew`, `redwood`, `padauk`, `amboynaBurl`, `bubinga`, `mahogany`, `sapele` (ribbon-striped), `cocobolo` and `purpleheart`
- dark: `walnut`, `burlWalnut`, `pitchPine`, `rosewood`, `wenge`, `bogOak` and `ebony`

Make your own by spreading one:

```typescript
import hsl from 'okhsl'

const smokedOak = {
  ...timbers.oak,
  title: 'Smoked oak',
  light: hsl.integer(61, 47, 35),
  dark: hsl.integer(58, 48, 24),
} satisfies Timber
```

Colors are packed sRGB numbers, which the presets write as whole OkHSL channels with [okhsl](https://www.npmjs.com/package/okhsl)’s `hsl.integer(hue, saturation, lightness)`. What a timber holds:

| Key | What it adds |
| --- | --- |
| `light`, `dark`, `ring` | the figure’s early and late wood and the thin, dark line between growth rings |
| `rings`, `ringFineness`, `meander` | how densely the growth rings lie (radians per meter across the grain), how thin their late wood is and how far they wander |
| `figure`, `variation` | how strongly the figure swings between light and dark, and how much the pieces cut from it differ in tone |
| `pores` | how strongly open pores stipple the surface and tooth it |
| `rays` | the glossy flecks of quartersawn oak |
| `knots` | dark eyes the rings swirl round |
| `burl` | clusters of eyes warping the rings |

A finish adds `roughness`, `gloss` (a clear coat) and `glossRoughness`, `stain`, `reflections`, `relief` (how deep pores and rings are cut), `grime` (what darkens a mask’s hollows), `scale` (how large the whole grain is drawn, 0.5 for half as large on a small piece) and `seed` (a whole number that picks another figure from the same timber, for when a knot or a burl’s swirl lands badly). Features a timber leaves out cost nothing: the graph skips them in uniform branches, which every pixel of a draw takes alike.

## Seeds

Three whole numbers pick a wood’s figure, its knots, burl, meander and the tone of every piece, and add up, 0 by default each:

- a finish’s `seed`, for one look,
- `setEnvironmentSeed(seed)`, for every wood on the page, like the seed a game’s world is built from,
- a mesh’s `userData.woodSeed`, for instances sharing one material, like four benches round a fountain.

None of them compiles anything or splits a material: the environment’s and the mesh’s seed reach the shader through a uniform three fills for every mesh as it draws it.

```typescript
setEnvironmentSeed(worldSeed)
benches.forEach((bench, index) => {
  bench.userData.woodSeed = index
})
```

## Grain

Where the grain lies decides the graph, and every graph is built once:

- `grain: 'attribute'`, the default, reads the vec3 attribute `woodGrain` the geometry bakes piece by piece: meters along the fibers, meters across them and a seed of the piece, so every stile, board and leg shows its own grain.
- `grain: 'x' | 'y' | 'z' | 'level'` runs the fibers along an axis of the mesh, or along whichever of x and z lies in the face. The rings lie round a pith some way off the piece, as round a log, so they arc through it and run on round its edges. All axes share one graph, as the axis is a uniform.
- `boards: layout` lays boards in staggered courses, mapped by world position so separate meshes continue each other’s joints, every board a piece of its own. On floors, ceilings and slopes they run along the layout’s `axis`, turned round y by its `angle` (π/4 lays them diagonally); on faces within 15° of upright they lie level along the face, or stand `walls: 'upright'`, whichever way the wall faces, so one material lines a whole room. `length: [Infinity, Infinity]` runs them unbroken, without butt joints, like a lining from floor to ceiling. All layouts share one graph, as the layout is uniforms too.

```typescript
const lining = new WoodMaterial({timber: timbers.cedar, roughness: 0.8}, {
  boards: {
    axis: 'x',
    angle: -Math.PI / 4,
    walls: 'upright',
    width: 0.25,
    length: [Infinity, Infinity],
    bevel: 0.008,
    seam: 0.005,
    seed: 7,
    seamColor: hsl.integer(56, 28, 11),
  },
})
```
- `graph: createWoodGraph(grain, mask)` runs any grain, like a frame’s attributes, with a mask of hollows (`hollow`), shade (`shade`) and relief of its own (`relief`). Build it once and hand it to every material that should share it.

## Other materials

The uniforms live in a `WoodUniforms` object the material holds as `wood`, read by dotted `materialProperty` paths (`material-graph-kit`), so a material of another class can run the graphs too, like a floor that mirrors the room:

```typescript
class MirroredFloor extends PlanarMirrorMaterial {
  readonly wood = new WoodUniforms

  constructor(layout: BoardLayout, finish: WoodFinish) {
    super()
    const graph = woodGraph('boards')
    this.wood.setBoards(layout)
    this.wood.setFinish(finish)
    this.colorNode = graph.color
    this.roughnessNode = graph.roughness
    this.normalNode = graph.normal
  }
}
```

## What still splits pipelines

Three compiles one pipeline per distinct shader, so each graph, what three itself varies per object (lighting, shadow receiving, instancing, `side`) and anything that replaces one of the material’s nodes splits them. Build on the shared nodes in `material.graph` (`color`, `roughness`, `relief`, `rings`, `pores`, `knot`, …) to extend a wood, and assign the same node objects to every instance of your subclass.

The material borrows `environment` and never disposes it. `glow` is light it gets from its surroundings beyond the scene’s lights, which it scatters back in its own color.
