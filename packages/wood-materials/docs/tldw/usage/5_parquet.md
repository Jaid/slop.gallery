# parquet

`parquet` lays blocks the same way, in a `pattern`: `'herringbone'`, `'chevron'`, `'basketweave'` or `'blocks'`, a running bond.

```typescript
const hall = new WoodMaterial({
  timber: timbers.walnut,
  roughness: 0.4,
}, {
  parquet: {
    pattern: 'herringbone',
    width: 0.07,
    length: 0.42,
    angle: Math.PI / 4,
    origin: [4, -2],
    bevel: 0.002,
    seam: 0.0008,
    seamColor: hsl.integer(49, 35, 5),
    seed: 11,
  },
})
```

- `origin` is where the pattern starts, in world x and z, like the middle of the room.
- `endGrain: true` stands the blocks on end, so the floor shows their rings as arcs, like an old workshop’s.
- Herringbone and basketweave only close if a block is as long as a whole number of them is wide, so they round `length` to that.
