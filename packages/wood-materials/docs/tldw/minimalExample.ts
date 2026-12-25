import WoodMaterial, {timbers} from 'wood-materials'

const table = new WoodMaterial({
  timber: timbers.walnut,
  roughness: 0.45,
}, {grain: 'x'})
// Changes the look live. Only uniforms change, so nothing compiles.
table.finish = {
  timber: timbers.burlWalnut,
  roughness: 0.3,
  gloss: 0.9,
}
