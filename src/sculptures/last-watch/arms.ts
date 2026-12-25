import type {ArmShape} from './Arm.ts'

import {cling, reach, scroll, scrollOn} from './course.ts'

/** The eight arms in the order they leave the crown, with how far around it from the front to the right, in degrees. No two do the same: some lie on the reef, some hold on to the tower, one feels for the light. */
export const arms = (): ReadonlyArray<ArmShape & {
  turn: number
}> => [
  {
    // a low festoon across the front of the reef
    name: 'festoon',
    turn: -2,
    thickness: 0.2,
    anchors: [
      reach([-0.12, 0.74, 1.22]),
      reach([-0.21, 0.6, 1.27], [0.5, -0.3, 0.6]),
      reach([-0.22, 0.44, 1.32]),
      reach([-0.12, 0.31, 1.35]),
      reach([0.05, 0.25, 1.37]),
      reach([0.23, 0.275, 1.385]),
    ],
    tip: scroll([0.38, 0.5, 1.4], [0, 0.1, 1], {
      by: 400,
      radius: 0.232,
    }),
  },
  {
    name: 'right',
    turn: 36,
    thickness: 0.235,
    anchors: [
      reach([0.64, 0.79, 1.19]),
      reach([1.07, 0.76, 1.08], [0.2, -0.6, 0.8]),
      reach([1.37, 1.02, 0.98]),
    ],
    tip: scroll([1.08, 1.47, 1.04], [0.1, 0, 1], {
      by: 430,
      radius: 0.32,
    }),
  },
  {
    // low across the reef, then up behind it
    name: 'heel',
    turn: 73,
    thickness: 0.2,
    anchors: [
      reach([0.87, 0.98, 0.66]),
      reach([1.1, 0.81, 0.28], [0.4, -1, 0]),
      reach([1.19, 0.71, -0.24]),
      reach([1.13, 0.7, -0.78]),
      reach([0.92, 0.86, -1.16]),
    ],
    tip: scroll([0.94, 1.36, -1.25], [0.3, 0, -1], {
      by: 420,
      radius: 0.28,
    }),
  },
  {
    // It feels for the lantern, just short of touching it.
    name: 'lantern',
    turn: 108,
    thickness: 0.22,
    anchors: [
      reach([0.84, 1.33, 0.4]),
      reach([1.16, 1.5, 0.13], [-0.4, -0.5, 0.5]),
      reach([1.32, 1.9, -0.18]),
      reach([1.21, 2.38, -0.45], [-0.6, 0, 0.8]),
      reach([0.96, 2.86, -0.54]),
      reach([0.8, 3.32, -0.43]),
      reach([0.85, 3.76, -0.25]),
    ],
    tip: scroll([0.68, 4.22, -0.1], [-0.15, 0, 1], {
      by: 420,
      radius: 0.24,
    }),
  },
  {
    // around the back above the door and once more to the front
    name: 'coil',
    turn: 140,
    thickness: 0.18,
    anchors: [
      cling(62, 1.3),
      cling(88, 1.38, -30),
      cling(114, 1.5),
      cling(142, 1.65),
      cling(172, 1.81, -60),
      cling(208, 1.97),
      cling(244, 2.09),
      cling(278, 2.19, -60),
    ],
    tip: scrollOn(322, 2.5, {
      by: 420,
      radius: 0.26,
    }),
  },
  {
    // up the left side, across the tower beneath its gallery and down behind it
    name: 'embrace',
    turn: 223,
    thickness: 0.22,
    anchors: [
      reach([-0.6, 1.46, 0.31]),
      reach([-1.02, 1.52, 0.38], [0, -0.8, 0.5]),
      reach([-1.31, 1.8, 0.33]),
      reach([-1.36, 2.2, 0.3], [0.3, 0, 1]),
      reach([-1.17, 2.6, 0.28]),
      reach([-0.86, 2.88, 0.2]),
      cling(-12, 3.03, 130),
      cling(28, 3.05),
      cling(70, 3.03, 110),
      cling(108, 2.95),
    ],
    tip: scrollOn(158, 2.6, {
      by: -420,
      radius: 0.24,
    }),
  },
  {
    // over the lower steps
    name: 'steps',
    turn: 266,
    thickness: 0.195,
    anchors: [
      reach([-0.83, 0.97, 0.57]),
      reach([-0.99, 0.9, 0.18], [0.4, -1, 0]),
      cling(-88, 0.96),
      reach([-1.06, 1.24, -0.7], [0.4, -1, 0]),
      reach([-1.27, 1.34, -0.96]),
    ],
    tip: scroll([-1.13, 1.02, -1.17], [-0.5, 0, -1], {
      by: -410,
      radius: 0.24,
    }),
  },
  {
    name: 'left',
    turn: 305,
    thickness: 0.215,
    anchors: [
      reach([-0.67, 0.73, 1.12]),
      reach([-0.89, 0.6, 1.15], [-0.2, -0.6, 0.8]),
      reach([-1.08, 0.66, 1.13]),
      reach([-1.16, 0.86, 1.1]),
      reach([-1.12, 1.11, 1.07]),
    ],
    tip: scroll([-1.29, 1.36, 1.06], [0, 0, 1], {
      by: 400,
      radius: 0.235,
    }),
  },
]
