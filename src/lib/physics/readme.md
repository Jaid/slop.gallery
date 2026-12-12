# Carrying, dropping and throwing

Every prop the player can pick up is a `GrabbableProp` (`src/components/Scene`) around a `GrabbableBody`: carried, its body is out of the physics where it was picked up and its group floats in front of the camera. Letting go has three parts, each in a file of its own.

## Where it leaves the hand

`PropPlacement.letGo` finds where a prop is let go of, from inside the player’s capsule (`origin`, 22 cm below the eye) toward where it was shown (`target`):

1. `sweep` casts every collider of the prop along that line and stops short of the first thing any of them meets, the player’s capsule left out.
2. Where the prop doesn’t fit there, like a large prop held against a wall that it reaches into from the start, `free` pushes it out of its deepest overlap, a little clear of it, again and again, as a hand squeezes something out of a corner.
3. Where that doesn’t free it, or pushes it through to the far side of something between it and the hand, the same is tried further back along the line, at ¾, ½, ¼ and right at `origin`.
4. Where it fits nowhere, it is let go of wherever it is in the least, and the solver pushes it out of the rest.

The same `letGo` places a carried prop in front of the camera every frame (`GrabbableProp`), so it is never shown reaching into a wall, a pedestal or the floor, and letting go puts it right where it was seen. A player standing still reuses the last answer for up to 0.1 s, as a prop of many hulls takes a while to place.

So a prop always leaves the hand near it. Only a prop that falls out of the world returns to its home pose (`GrabbableBody.recover`).

## Passing through the player

A hand lets go of things within the body’s reach, so a prop often leaves the hand partly inside the player’s capsule, and always does when the player looks down at its feet. The player’s capsule therefore has a collision group of its own (`collisionGroups.ts`), which `Player` gives `ego-player` through `collisionGroups`. Every prop that leaves the hand, by a throw, a drop or `fling`, and every thrown work starts a `PlayerGrace`: its colliders drop the player’s group for at least `graceTime` (0.25 s) and then until they are 4 cm clear of the capsule. Meanwhile neither shoves the other, so a prop dropped at the feet falls straight down through the legs and stays there until the player steps off it. Everything else still collides as ever. `Player` steps every grace after each physics step, and grabbing ends one at once.

## How it flies

`throwMotion.ts` turns the prop’s mass and the player’s motion into a `Toss`: the velocity and spin it leaves with, and how much of a run-up (`drive`) and of a jump (`rise`) went into it, which its sound follows.

- **Mass:** `throwSpeedFor` gives an orb (`orbMass`, 2 kg) 10 m/s. Heavier things have to share the arm’s swing with their mass (a pumpkin 7.5 m/s, a Knot at `knotMass`, 20 kg, 3.9 m/s), and light ones slip off the fingers with little to push against (a palette knife peaks at 13.5 m/s, a leaf 4.8 m/s), so both fly short. `GrabbableBody.mass` sums the colliders’ masses, disabled ones included. Colliders without a mass of their own weigh by their volume at Rapier’s default density of 1 kg/m³, next to nothing for something hand-sized, so every grabbable prop gives its colliders theirs. A `mass` on the `RigidBody` would do nothing, as react-three-rapier hands it to none of them, so `GrabbableProp` doesn’t take one. A work weighs `workAreaMass` per cm² of its frame’s face (`PortraitFrame.mass`).
- **Moving with the player:** whatever leaves the hand carries on with the body’s actual velocity (`carrierVelocity`, level while grounded). A drop on the run therefore sails on like a small throw, and a drop mid-jump flies on up. A drop standing still just falls, without a spin.
- **Run-up:** running in the direction of the throw adds up to a fifth to the arm’s speed at a full sprint (9 m/s). Lift scales with that speed so a level throw can rise from the hand to the crosshair. The player’s forward momentum still gives it a flatter arc than a standing throw.
- **Portrait sprint throw:** at a horizontal speed of at least 8 m/s toward the throw, the frame leaves face-up, edge-first along its flight path. It spins like a frisbee at three turns per second around the face normal. Below that speed it leaves upright and tumbles.
- **Spin:** a prop tumbles about all three axes (`throwSpin`) by how hard it was thrown. A prop that `rolls`, like every orb, instead rolls forward toward where it heads, like a bowling ball, at three turns per second for a standing throw (`rollSpin`), more or less by its speed. At the same 8 m/s sprint (`sprintThrowDrive`) it spins like a top around the world’s up instead (`topSpin`). A drop on the move rolls a little along the carried velocity. The spin is only a rotation around the prop’s own middle and doesn’t bend its flight, since Rapier knows no air. Only once it touches down does friction turn it into a roll.
- **Coming to rest:** a ball touches what it lies on at a single point, so Rapier’s friction never slows its roll, nor its spin in place. While something bears it, `resistRolling` (`rollingResistance.ts`) therefore slows a prop that `rolls` after every physics step: its roll and glide by 1 m/s², its spin around where it touches by 8 rad/s². A ball knocked at 2 m/s stops within 2 m, an orb spun up by a sprint throw spins out within about 3 s. In flight it is left alone.
- **Jump shot:** rising at the start of a jump turns the throw up to 40° higher and two fifths softer, by how much of the jump’s takeoff speed is left. It lobs up high and drops steeply, like a basketball shot. Falling, backing away or running sideways only adds the body’s velocity.

The `throw_prop` tool throws at the prop’s own `throwSpeedFor` unless told a speed. `renderFusion.ts` keeps throwing orbs at `throwSpeed`.

## Restless bodies

A body that hangs and swings, like a chandelier (`SwingingFixture`), has `canSleep={false}`: its gentle swing moves slower than Rapier puts bodies to sleep at, which would stop it dead mid-swing. `useRestlessBody` makes it a `RestlessBody` of the room it is mounted in (`userData.room`), which lays it to rest: back in the pose it was made in, still, its object drawn there (react-three-rapier leaves a sleeping body’s object where it was last drawn), and asleep from the step after, costing the physics nothing until something touches it. It is laid to rest after its first step, since the joints made with it wake it in that one, and again whenever its room drops out of the rooms the player’s whereabouts keep on (`World.activeRooms`, in the gallery the player’s room and those its fences keep enabled in `activations.ts`), so nothing swings on out of sight. Falling asleep waits a step for its colliders to follow it back, as a sleeping body whose colliders move can wake again for good, like the Lobby chandeliers’ near the mesh of the vault over them. `?test=true` snapshots list every restless body with its room and whether it sleeps.

## Validation

`test/unit/grabbable-body.test.ts` covers letting go into a wall and with no room, the grace (a player walking on through a prop dropped at its feet with `EgoMotor`; without the player’s own group, it shoves the prop along or climbs over it), drops and throws on the run and by mass. `test/unit/props.test.ts` covers `sweep` and `letGo`, `test/unit/throw-motion.test.ts` covers `toss` and its sound. `test/unit/restless-body.test.ts` covers laying restless bodies to rest by the player’s whereabouts, and `test/unit/lobby-chandelier.test.ts` a Lobby chandelier laid to rest mid-swing under its vault.
