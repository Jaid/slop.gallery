import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'
import UpholsteredSeatGeometry from '#src/lib/gallery/lodgeInterior/UpholsteredSeatGeometry.ts'

/** a foot of a seat, from the middle of the carpet in meters, turned around y by `yaw` radians */
export type Foot = {
  x: number
  yaw: number
  z: number
}

/** Where the feet of the seats press on the floor round the carpet’s middle, whether on the carpet or beside it. */
export default function seatFeet(): Array<Foot> {
  const {armchairs, armchairSpread, rug, seatWidth, sofa} = lodgeInterior
  const {armWidth, depth, footInset} = UpholsteredSeatGeometry
  const seats = [
    {
      ...sofa,
      width: sofa.seats * seatWidth + armWidth * 2,
    },
    ...armchairs.map(armchair => ({
      ...armchair,
      width: seatWidth + armchairSpread + armWidth * 2,
    })),
  ]
  return seats.flatMap(({position, width, yaw}) => [-1, 1].flatMap(sideX => [-1, 1].map(sideZ => {
    const x = sideX * (width / 2 - footInset)
    const z = sideZ * (depth / 2 - footInset)
    return {
      x: position[0] - rug.position[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
      yaw,
      z: position[2] - rug.position[2] - x * Math.sin(yaw) + z * Math.cos(yaw),
    }
  })))
}
