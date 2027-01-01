/**
 * The files whose geometry or textures the production build generates in place of the browser, as globs relative to the repository.
 * Only those belong here that take longer to generate than their snapshots take to download and unpack; the rest load sooner without them. `bun scripts/checkBaking.ts` lists which of them don’t and which others do.
 */
const bakingTargets = {
  geometry: [
    'src/lib/gallery/OculusGroundGeometry.ts',
    'src/lib/gallery/moonfall/CraterGeometry.ts',
    'src/sculptures/{half-the-year/components/HalfTheYear,last-watch/components/LastWatch,the-twelfth-hour/components/TheTwelfthHour,thousandth/components/Thousandth,upwelling/components/Upwelling}SculptureModel/index.tsx',
  ],
  staticTextures: [
    'packages/knot-materials/src/entries/{great_cat_emergence,felidae_nocturne}/Material.ts',
    'packages/knot-materials/src/candidates/{claude_haiku/lib/knotArcLength,deepseek/lib/interference}.ts',
  ],
}

export type BakingPass = keyof typeof bakingTargets

export default bakingTargets
