# material-graph-kit

Helpers for Three.js/TSL node materials whose instances share **one node graph and one compiled pipeline**, each drawing with values of its own, as `metal-materials` and `wood-materials` do.

```typescript
import {feature, heightNormal, materialList, materialProperty, visibleDetail} from 'material-graph-kit'

const tint = materialProperty('tint', 'color')
const rings = materialProperty('wood.rings', 'vec4')
const panels = materialList('panels', 'vec4', 8)
```

- `materialProperty(name, type)` is a uniform read from the property `name` of whatever material is being drawn, so one graph serves every material. A dotted name, like `wood.rings`, reads a property of an object the material holds, so a group of uniforms can live on materials of any class. It reads a neutral value (black, zero) for a material without the property, like the shadow pass’ own, into which three builds a material’s color node too. Keep the values in objects (`Color`, `Vector4`): three tells materials apart by whether their numbers are 0, so a number crossing 0 rebuilds the material.
- `materialList(name, type, capacity)` does the same for a list the material holds, of which every material may have a different number of entries up to `capacity`: `Loop(panels.count, ({i}) => panels.element(i))`. It is empty for a material without the property.
- `feature(enabled, build, fallback?)` builds what a feature adds only where the uniform `enabled` is above 0. Every pixel of a draw takes the same branch, so materials without the feature pay nothing for it, and derivatives taken inside stay valid.
- `heightNormal(height, normal?)` turns a procedural height in meters into a view-space normal by Mikkelsen’s surface gradient, without UVs or tangents, tilting the surface’s own normal or one given, like one an analytic bevel already tilted.
- `riseNormal(rise, normal?)` does the same from how far the height rises across a pixel to the right and one down the screen, for heights whose slope is known better than from the neighboring pixels, like one averaged over several samples.
- `visibleDetail(footprint, size)` is 1 while features of `size` meters span several pixels of the footprint and fades to 0 before they could alias.

It needs WebGPU (`three/webgpu`).
