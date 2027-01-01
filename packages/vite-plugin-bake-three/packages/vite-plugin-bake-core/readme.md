# vite-plugin-bake-core

Shared infrastructure for annotation-free Vite resource compilers. The primary user-facing package is `vite-plugin-bake-three`; its geometry, texture and R3F passes are nested workspace packages built on this core.

## Separation of responsibilities

- `SourceGraph` parses source, resolves lexical/import bindings and follows re-exports. It does not import application modules into the build process.
- `Recipe` slices referenced declarations, rejects unsupported capabilities, guards captured state and evaluates the resulting closed expression in a bounded JavaScript VM. TypeScript is erased with Babel; actual approved library algorithms do the work.
- `SnapshotWriter` serializes supported owned object graphs with exact binary buffers, reference identity, supported prototypes and explicit native allocation recipes.
- The Vite plugin discovers definition/call boundaries, performs replacements, emits content-addressed assets, supplies source maps, tracks watch dependencies and removes unused assets.
- The dependency-free browser runtime fetches/decompresses each retained snapshot once and returns synchronous factories that reconstruct fresh resource graphs.

`math` plus its exported subpaths (`math/noise`, `math/random`, `math/time`, `math/shapes`, `math/geometry`, `math/color`, `math/ik`, `math/view`) are built-in trusted capabilities for every adapter. Seeded PRNG/noise operations are available under the default strict policy. `./three` contains the reusable Three capability/type adapter. Optional CSG support is imported lazily. `./runtime` contains no Vite, Babel, Node, Three, math or canvas implementation imports.

## Adapter API

```ts
import createBakePlugin, {type BakeAdapter} from 'vite-plugin-bake-core'

const adapter: BakeAdapter = {
  name: 'my-resources',
  modules: new Map([
    ['my-resource-library', {Resource}],
  ]),
  roots: new Set([Resource]),
  types: [{
    name: 'Resource',
    module: 'my-resource-library',
    prototype: Resource.prototype,
    resource: 'example',
  }],
  accepts: kinds => kinds.has('example'),
}

export default () => createBakePlugin(adapter)
```

Each native type names its runtime import and prototype. `allocate` can name a registered no-argument native constructor, and `allocationArguments` supplies explicit initialization arguments when native identity/internal setup requires them. `omit` names properties generated afresh by that allocation, such as native IDs and UUIDs. Unlisted properties are serialized only when supported by the object-graph format. `readCanvas` is an optional build-only raster adapter; `loadModule` can lazily provide an optional approved native module.

Adapters are a **trust boundary**: approving a module/function permits its native implementation to run. They must not advertise nondeterministic or externally side-effecting APIs as deterministic capabilities. The VM is a bounded evaluation tool, not a security sandbox for untrusted repository code.

Free randomness is rejected by default. Set `allowFreezingRandomness: true` on a bake plugin when build-to-build variation is acceptable: `Math.random()`, `math/random`'s `isaac32.seed()`, `isaac64.seed()` and `mulberry32.seed()`, and Three's default-random `SimplexNoise` constructor may then execute once during evaluation. Their resulting resource/data state is serialized normally, so runtime mounts still receive the frozen build result rather than fresh randomness.

## Conservative behavior

The compiler supports ordinary constants, local algorithms, helpers and approved library operations. Mutable bindings, observed captured-state writes, stateful captured closures, captured resource aliases, clocks, free randomness unless explicitly enabled, unknown globals/imports, async execution, accessors, private class fields and unsupported serialized values cause a candidate to remain unchanged.

This is not whole-program alias analysis or a proof that arbitrary user code is pure. It assumes unmodified platform/library intrinsics and normal resource ownership. Cross-module mutation through unrelated escape paths is outside the supported model. Call sites with genuinely open inputs remain runtime work; the compiler does not execute React components to guess their inputs.

Resource instances are never pooled across calls. The format preserves cycles, Maps/Sets, null prototypes, special numeric values and multiple views of the same owned ArrayBuffer. Arrays with holes/custom properties, shared-memory buffers, function-valued instance properties and unsupported descriptors/prototypes are refused rather than approximately serialized.

## Selecting files and recipes

Every pass analyzes each source file in the project root by default. `include` takes one filter or an array of them, and any filter that matches includes:

```ts
include: [
  // a glob, relative to the project root unless absolute
  'src/lib/gallery/moonfall/**',
  // a RegExp or a predicate, tested against the normalized absolute filename
  /\/knot-materials\/src\/entries\//u,
  // only the candidates whose scope path matches the minimatch pattern, in the files the glob matches
  {glob: 'src/lib/gallery/antechamberDome.ts', scope: 'antechamberDomeGeometry'},
],
```

A candidate’s scope path joins the names around it with slashes, outermost first: the functions, classes, methods, properties and variables it sits in, then its own name, which a definition declares and a call takes from its callee. `function antechamberDomeGeometry()` is `antechamberDomeGeometry`, the `new SphereGeometry()` inside it `antechamberDomeGeometry/SphereGeometry`, `geometry = new TorusKnotGeometry()` in `class Sculpture` is `Sculpture/geometry/TorusKnotGeometry` and a call at module level, like `cutArchitectures(walls)`, just its callee’s name. Every diagnostic in the report (`report: true`) carries its `scope`, so patterns can be read off a previous build. As in paths, `*` stays within one name and `**` spans several, so `Sculpture/**` selects everything in the class but not the class itself; `Sculpture{,/**}` selects both.

A whole-file filter wins over scoped filters for the same file. Files no filter matches aren’t analyzed at all, which is where most of a build’s baking time goes, so narrow filters also make builds faster. A call into a definition that is included in its own module defers to it; a call into one whose scope is left out bakes at the call site if the call itself is included. `exclude` removes files after `include` and is tested like a RegExp or predicate filter.

## Build and transport behavior

### Specialized codecs and coupled expressions

An adapter can supply `SnapshotCodec` records with `test(value)`, `encode(value)`, a resource kind and the runtime module/export to import. The payload is encoded through the same snapshot graph, preserving aliases to other resources and avoiding duplicate buffers. Browser codecs provide `allocate()` and `hydrate(target, data)`. Allocation produces stable placeholders; hydration runs after the ordinary object graph is restored, allowing cycles such as `geometry.boundsTree.geometry === geometry`. Codecs must handle their own native-library state and must not invoke a full expensive rebuild during hydration.

Adapters can also contribute custom `BakeCandidate`s containing a closed expression and a set of source edits. These edits are applied together only after successful evaluation, serialization and size checks. This supports coupled recipes such as an owned geometry initializer plus its later MeshBVH constructor without teaching the generic compiler about BVHs. Existing definition and expression candidates continue to work normally.

`Recipe.evaluateValue(path, timeout, expression)` exposes the same bounded, guarded dependency evaluation for compilers that produce plain data rather than serialized resources. The R3F compiler uses it after lowering supported JSX to inert data. It does not turn the evaluator into a React renderer or allow executing arbitrary browser APIs.

Snapshots use a small JSON graph header followed by binary buffer payloads. Brotli at its highest quality is a transport choice, not image conversion or numeric quantization. Its large window finds the repeats across a whole snapshot, like walls that share their trim, which shrinks geometry to about 40% of what gzip achieves. Browsers decode Brotli only as a content encoding, which static hosts rarely let precompressed files use, so the runtime decodes snapshots with the bundled `decode-brotli` (about 68 kb compressed). Disabling `compress` skips that step at the cost of larger downloads. The browser path requires ES-module top-level await and fetch.

Each generated module awaits its own download, so modules in one chunk would fetch their snapshots one after another. HTML entries therefore get a `<link rel="preload" as="fetch" crossorigin>` for every snapshot their static imports reach, and all of them download with the page. Snapshots behind dynamic imports are not preloaded.

Each plugin instance has separate build state. Watch builds start fresh, and referenced source/re-export files are watched. Artifacts deduplicate by content hash and can be cached by the serving infrastructure. There is no persistent evaluation cache.

`report: true` emits `bake-<adapter-name>.json` into the build output, with relative source paths and truncated source expressions, not just aggregate counts. It is off by default, since the output usually gets published; `onDiagnostic` receives the same diagnostics during the build without emitting anything.

`evaluationMs` is what a recipe took in the sandbox, whose guards can slow it down severalfold, so it doesn’t tell whether baking pays off. `benchmark: true` also measures every baked recipe without the sandbox (`generationMs`) and the unpacking of its snapshot (`unpackingMs`). Baking pays off where generating takes longer than downloading and unpacking.

The timeout bounds JavaScript execution of a recipe; it is not a memory sandbox or a reliable interruption boundary for every native library call. Artifact and canvas size limits constrain supported outputs, not all possible temporary allocations inside trusted native code.

## Tests

```sh
bun test ./test
```

Compiler tests exercise binding identity, re-exports, TypeScript, captured-state rejection, timeout handling and snapshot identity. The two resource packages supply format-specific and real Vite integration regressions.
