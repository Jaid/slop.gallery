# metal-materials

One physically based Three.js/TSL metal for any number of looks, from lacquered gold to blackened iron. Every look is a plain `MetalFinish` object that the material reads from uniforms, so all of them share **one shader graph and one compiled pipeline**: a new finish, or a hundred materials of different finishes, compiles nothing new, and a finish can change live.

```typescript
import MetalMaterial, {finishes} from 'metal-materials'

const rail = new MetalMaterial(finishes.steel, {environment: studio})
const chandelier = new MetalMaterial(finishes.antiqueBrass, {environment: studio})

rail.finish = finishes.gold // only uniforms change
```

It needs WebGPU (`three/webgpu`) and no textures, UVs or tangents: every pattern follows the mesh’s local position in meters, so it stays on an object that moves, and fine relief fades to its average before it could shimmer.

## Finishes

| Finish | Look |
| --- | --- |
| `gold` | lacquered polished gold, dulled patches, faint lathe rings, a clear coat |
| `steel` | satin stainless steel brushed along y |
| `brass` | polished brass, rubbed a little dull |
| `antiqueBrass` | hammered brass with clouds and freckles of verdigris |
| `bronze` | hand-rubbed bronze with a darker patina |
| `gunmetal` | dark cast gunmetal, rubbed brighter in places |
| `forgedSteel` | hand-forged steel with ragged dark blotches and hammer dents |
| `wroughtIron` | blackened iron under its scale, with a rusty bloom |

Make your own by spreading one:

```typescript
const paintedIron = {
  ...finishes.wroughtIron,
  title: 'Green-black wrought iron',
  color: 0x2A_37_32,
  patina: undefined,
} satisfies MetalFinish
```

Colors are sRGB hex numbers or linear RGB triples, like measured reflectances. The features of a finish:

| Key | What it adds |
| --- | --- |
| `color`, `roughness`, `metalness` | the base metal: reflectance, blur and how much is bare metal |
| `wear` | broad, soft patches where the polish has dulled |
| `patina` | clouds of another surface, like verdigris, rust or oxide, with optional freckles; `coverage` 1 covers all of it unless a wide `softness` leaves its edges thin |
| `grain` | stretched streaks, like brushing, turning rings or a casting’s grain |
| `hammer` | dimples of a hammered sheet |
| `lacquer` | a clear coat with a crisp glint |
| `polish` | how much smoother a mask’s polished points are, like burnished ridges |
| `grime` | what gathers in a mask’s hollows: dirt and old size in carving, verdigris on bronze, rust in pits |

Features a finish leaves out cost nothing: the graph skips them in uniform branches, which every pixel of a draw takes alike.

## Masks

What the geometry knows about a point goes into a mask, each part from 0 to 1: `hole` shows dark, unlit scale, like a visor’s slits, `polish` keeps a point bright, smooth and free of patina, like a rubbed ridge or a honed edge, and `grime` gathers the finish’s grime, like a carving’s hollows. The finish tells how the metal takes them (`polish`, `grime`).

- `mask: 'steelMask'` reads hole and polish from a `vec2` attribute of that name. Every metal reading the same attribute shares one graph.
- `graph: createMetalGraph({polish, grime, hole})` takes any nodes, like a frame’s cavity attribute or a die texture. Build it once and hand it to every material that should share it.

```typescript
const frameGraph = createMetalGraph({
  polish: cavity.negate().smoothstep(0.15, 0.7),
  grime: cavity.smoothstep(0.1, 0.8),
})
const gilt = new MetalMaterial({...finishes.gold, grime: {amount: 0.5, color: 0x5A_33_10, roughness: 0.55}}, {graph: frameGraph})
```

## What still splits pipelines

Three compiles one pipeline per distinct shader, so anything that changes the shader’s text splits them:

- each graph: the plain one, one per mask attribute and every graph built by `createMetalGraph`
- what three itself varies per object, like lighting, shadow receiving, instancing or `side`
- anything that replaces one of the material’s nodes, like a subclass adding an engraving

Build on the shared nodes in `material.graph` (`reflectance`, `roughness`, `relief`, `metalness`, …) to extend a metal, and assign the same node objects to every instance of your subclass, so they share their build too. Values that differ between instances go into material properties read by `materialProperty` from `material-graph-kit`:

```typescript
class EngravedRing extends MetalMaterial {
  readonly ring = new Vector4

  constructor(radius: number) {
    super(finishes.bronze)
    this.ring.x = radius
    shared ??= engrave(this.graph, materialProperty('ring', 'vec4'))
    this.normalNode = shared.normal
  }
}
```

`materialProperty(name, type)` reads the property of whatever material is being drawn, and a neutral value for one without it, like the shadow pass’ own material. Keep such values in objects (`Color`, `Vector4`): three tells materials apart by whether their numbers are 0, so a number crossing 0 rebuilds the material.

## Environment

`environment` is what the metal reflects instead of the scene’s environment. The material borrows it and never disposes it. A softly lit studio, like a procedural softbox texture, gives polished metal crisp highlights even in a dim scene, where the scene’s own environment would leave it dull.

`environmentIntensity` is how strongly it reflects its own `environment`, 1 by default. The strength of the scene’s environment is the scene’s own `environmentIntensity`.

## Helpers

`material-graph-kit` holds what the graph is built with and what extending it takes: `materialProperty`, `feature` (uniform branches), `heightNormal` and `visibleDetail`.
