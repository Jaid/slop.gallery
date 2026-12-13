// Builds the crate into src/wireframe_mask.wasm, with SIMD. Needs Rust with the wasm32-unknown-unknown target and Binaryen’s wasm-opt in the PATH, which reads the features the module uses off its target features section.
// usage: bun scripts/buildWasm.ts
import {join} from 'node:path'

const root = join(import.meta.dir, '..')
const crate = join(root, 'crate')
const output = join(root, 'src', 'wireframe_mask.wasm')
await Bun.$`cargo build --quiet --release --target wasm32-unknown-unknown`.cwd(crate).env({
  ...process.env,
  RUSTFLAGS: '-C target-feature=+simd128',
})
await Bun.$`wasm-opt -O3 ${join(crate, 'target', 'wasm32-unknown-unknown', 'release', 'wireframe_mask.wasm')} -o ${output}`
console.log(`${output}: ${Bun.file(output).size} bytes`)
