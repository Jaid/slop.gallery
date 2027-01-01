import type {Candidate} from './candidates.ts'
import type {IncludeFilter} from './filters.ts'
import type {NodePath} from '@babel/traverse'
import type * as t from '@babel/types'
import type {Arrayable} from 'type-fest'

export type Atom = {ref: number} | {special: '-0' | '-infinity' | 'infinity' | 'nan' | 'undefined'} | boolean | number | string | null
export type SnapshotNode =
  | {
    allocate?: string
    allocationArguments?: Array<Atom>
    kind: 'object'
    ownsCanvas?: boolean
    properties: Array<[string, Atom]>
    prototype?: string
    resource?: string
  }
  | {
    buffer: Atom
    kind: 'view'
    length: number
    offset: number
    type: string
  }
  | {
    codec: string
    data: Atom
    kind: 'codec'
  }
  | {
    entries: Array<[Atom, Atom]>
    kind: 'map'
  }
  | {
    height: number
    kind: 'canvas'
    pixels: Atom
    width: number
  }
  | {
    kind: 'array'
    values: Array<Atom>
  }
  | {
    kind: 'buffer'
    length: number
    offset: number
  }
  | {
    kind: 'set'
    values: Array<Atom>
  }
export type Snapshot = {
  nodes: Array<SnapshotNode>
  root: Atom
}
export type NativeType = {
  /** Constructor used to establish fresh native identity before restoring properties. */
  allocate?: string
  allocationArguments?: ReadonlyArray<unknown>
  module: string
  name: string
  omit?: ReadonlyArray<string>
  prototype: object
  resource?: string
}
export type CanvasPixels = {
  data: Uint8Array
  height: number
  width: number
}
/** A codec restores one specialized object without teaching the generic runtime its library. */
export type SnapshotCodec = {
  encode: (value: object) => unknown
  exportName: string
  module: string
  name: string
  resource: string
  test: (value: object) => boolean
}
export type BakeAdapter = {
  accepts: (resources: ReadonlySet<string>) => boolean
  candidates?: (source: SourceModule) => Promise<ReadonlyArray<Candidate>>
  codecs?: ReadonlyArray<SnapshotCodec>
  /** Lazily resolve optional, explicitly approved native modules. */
  loadModule?: (source: string, options?: {allowFreezingRandomness?: boolean}) => Promise<Readonly<Record<string, unknown>> | undefined>
  /** These modules are trusted capabilities, not arbitrary application imports. */
  modules: ReadonlyMap<string, Readonly<Record<string, unknown>>>
  name: string
  ownsCanvas?: (value: object) => boolean
  readCanvas?: (value: object) => CanvasPixels | undefined
  roots: ReadonlySet<unknown>
  types: ReadonlyArray<NativeType>
}
export type BakeDiagnostic = {
  bytes?: number
  evaluationMs?: number
  expression: string
  file: string
  /** with `benchmark`, the milliseconds the application would take to generate the value itself */
  generationMs?: number
  line: number
  rawBytes?: number
  reason?: string
  resources?: Array<string>
  /** the candidate’s scope path, which a scoped include filter matches */
  scope: string
  status: 'baked' | 'skipped'
  /** with `benchmark`, the milliseconds the application takes to unpack the downloaded snapshot */
  unpackingMs?: number
}
export type BakeOptions = {
  /** Permit nondeterministic random sources to run once at build time and freeze their result into the artifact. */
  allowFreezingRandomness?: boolean
  /** Measure how long the application would take to generate every baked value itself and how long to unpack its snapshot, for the diagnostics’ `generationMs` and `unpackingMs`; off by default, as it generates everything twice. */
  benchmark?: boolean
  /** Brotli is decoded once at module load, never in a resource constructor. */
  compress?: boolean
  /** Tested against normalized absolute filenames after include. */
  exclude?: ((id: string) => boolean) | RegExp
  /**
   * Files to analyze, and optionally which candidates in them, by scope path; any matching filter includes. Defaults to every file in the project root.
   * Dependencies are still followed outside these files.
   */
  include?: Arrayable<IncludeFilter>
  /** Maximum uncompressed size of one artifact. */
  maxBytes?: number
  /** Ignore small snapshots for which an extra request is unlikely to pay for itself. */
  minimumBytes?: number
  onDiagnostic?: (diagnostic: BakeDiagnostic) => void
  /** Emit a machine-readable report with successful recipes and skipped resource candidates; off by default. */
  report?: boolean
  /** Maximum execution time of one closed recipe, in milliseconds. */
  timeoutMs?: number
}
export type SourceModule = {
  ast: t.File
  code: string
  id: string
  path: NodePath<t.Program>
}
export type ResolveModule = (source: string, importer: string) => Promise<string | undefined>

export class NotBakeableError extends Error {
  override name = 'NotBakeableError'
}
