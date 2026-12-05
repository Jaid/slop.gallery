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
| `color`, `roughness`, `metalness`, `reflections` | the base metal: reflectance, blur, how much is bare metal and how strongly it reflects its environment |
| `wear` | broad, soft patches where the polish has dulled |
| `patina` | clouds of another surface, like verdigris, rust or oxide, with optional freckles |
| `grain` | stretched streaks, like brushing, turning rings or a casting’s grain |
| `hammer` | dimples of a hammered sheet |
| `lacquer` | a clear coat with a crisp glint |

Features a finish leaves out cost nothing: the graph skips them in uniform branches, which every pixel of a draw takes alike.

## What still splits pipelines

Three compiles one pipeline per distinct shader, so anything that changes the shader’s text splits them:

- `mask`: a geometry attribute (`vec2`: how deep in a hole, how polished) that shows dark scale in holes, like a visor’s slits, and keeps polished edges bright. Every metal reading the same attribute shares one graph.
- what three itself varies per object, like lighting, shadow receiving, instancing or `side`
- anything that replaces one of the material’s nodes, like a subclass adding an engraving

Build on the shared nodes in `material.graph` (`reflectance`, `roughness`, `relief`, `metalness`, …) to extend a metal, and assign the same node objects to every instance of your subclass, so they share their build too.

## Environment

The material borrows `environment` and never disposes it. A softly lit studio, like a procedural softbox texture, gives polished metal crisp highlights even in a dim scene, where the scene’s own environment would leave it dull.

## Helpers

`heightNormal(height)` turns a procedural height in meters into a view-space normal by Mikkelsen’s surface gradient, without UVs. `visibleDetail(footprint, size)` is 1 while features of `size` meters span several pixels and fades to 0 before they could alias.
