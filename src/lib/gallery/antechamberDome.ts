/** The Antechamber’s dome: a hemisphere rising from a round opening in its flat ceiling, its corners left as flat pendentives, whose flutes, windows and cupola `AntechamberDome` builds inside it. Lengths are in meters. */
const antechamberDome = {
  /** a hand’s width short of the walls’ faces, 3.895 m from the room’s center */
  radius: 3.8,
  /** height of the springing above the floor: the top of the 18 cm ceiling slab under the room’s 7 m */
  springY: 7.07,
}

/** Height of the dome’s crown above the floor. */
export const antechamberDomeCrownY = antechamberDome.springY + antechamberDome.radius

export default antechamberDome
