// Match Vite’s ESM resolution. Without exports maps, Bun selects the CommonJS build of Rapier, loading a second Fiber and Three’s deprecated CommonJS build.
await Bun.plugin({
  name: 'esm-mains',
  setup(build) {
    build.onLoad({filter: /[/\\]react-three-rapier\.cjs\.js$/u}, ({path}) => ({
      contents: `export * from ${JSON.stringify(path.replace(/\.cjs\.js$/u, '.esm.js'))}`,
      loader: 'js',
    }))
  },
})
