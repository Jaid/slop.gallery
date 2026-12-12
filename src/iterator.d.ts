export {}

declare global {
  // Chromium and Bun implement Iterator.concat, but TypeScript’s esnext lib doesn’t declare it yet.
  interface IteratorConstructor {
    concat: <T extends Array<Iterable<unknown>>>(...items: T) => IteratorObject<T[number] extends Iterable<infer Item> ? Item : never, undefined>
  }
}
