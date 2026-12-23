/** Items that are gradually joined into groups. */
export default class Groups {
  private readonly links: Uint32Array

  constructor(count: number) {
    this.links = new Uint32Array(count)
    for (let item = 0; item < count; item++) {
      this.links[item] = item
    }
  }

  join(a: number, b: number) {
    this.links[this.of(a)] = this.of(b)
  }

  /** the item that stands for the whole group of this one */
  of(item: number) {
    const {links} = this
    while (links[item] !== item) {
      links[item] = links[links[item]]
      item = links[item]
    }
    return item
  }
}
