# Sculptures

The Salon displays one sculpture on its permanent 3.2 m × 3.2 m stone socket. The environment seed picks from the ordered registry in `index.ts`, independently of the fountain or other exhibits. Seed 0 always shows the first entry: **Block**, an upright block of the same sawn stone as its socket. The seed rolls the stone both are cut from on its own (`src/stones`); `?stone=<id>` picks one. A brass plate on the socket’s face toward the doorway is engraved with the work’s title over the model that made it and the year, from its `metadata.ts`.

**Antiphon** (`?room=salon&sculpture=antiphon`) is a single loop of carved stone with seven twisting flutes and two hollow, scalloped bells. From the doorway its throats cross; orbit it with V to see the space between them.

**Soundings** (`?room=salon&sculpture=soundings`) is a stone nautilus. Sixteen pierced chambers grow in a spiral from its eye to a lip that curls out toward the doorway. Walk around it to see the narrow ends of the openings in the folded back of the shell.

**Tide Ledger** (`?room=salon&sculpture=tide-ledger`) is a coiled ammonite with one flank cut away. A groove notches the partitions between its chambers. Follow them out from the eye to the hollow mouth, then walk around the socket to see the growth ribs on the uncut side.

Use `?room=salon&sculpture=<id>` to preview any work regardless of the seed. An unknown ID falls back to the seeded pick.

## Contributing a sculpture

1. Create `src/sculptures/<id>/<Name>Sculpture.ts` extending `base/Sculpture.ts`. Give it a stable ID matching its folder, a title, a description, its bounding size as **[width, height, depth] in meters** and its **mass in kilograms**. For solid stone, estimate mass from the volume of stone and its density. Keep this module lightweight: implement `loadModel()` with a dynamic import of `./components/<Name>SculptureModel/index.tsx`, as in `block/BlockSculpture.ts`.
2. Record who made it in `src/sculptures/<id>/metadata.ts`, a `SculptureMetadata` like a Knot’s authorship: the model under `author.model` (its title, plus its slug and effort level where known), the harness it ran in and `createdAt`, the Unix time **in seconds** it was made. The class exposes it as `metadata`.
3. Build the model around the **center of its foot at local [0, 0, 0]**, with +Y up. The host supplies the fixed socket, the sculpture’s dynamic rigid body and the V-to-orbit interaction. Include colliders matching the work and distribute the supplied `mass` across them. Use the supplied `material` on every visible mesh. It is the same instance the socket uses; do not clone, mutate or dispose of it. Cast and receive shadows and dispose of geometry the model creates on unmount.
4. Append the class to `sculptures` in `index.ts` under its ID. No Salon changes are needed. As with fountains, changing the pool can change nonzero seeds’ picks; keep the first entry in place for seed 0.
5. Run `bun test test/unit/sculptures.test.ts` to check the catalog, socket fit, lazy model loaders, and seed/preview selection. With WebGPU Chromium on `BROWSER`, `bun run test:live:sculptures` also verifies that each mounted sculpture shares the actual socket material. Inspect the work in the Salon using its preview URL.
