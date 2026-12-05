import type {RigidBody, Rotation, Vector} from '@dimforge/rapier3d-compat'
import type {Object3D, Quaternion, Vector3} from 'three/webgpu'

const still: Vector = {
  x: 0,
  y: 0,
  z: 0,
}
/** every restless body there is, until it is disposed of */
const restless = new Set<RestlessBody>

/**
 * A dynamic body that never falls asleep by itself (`canSleep={false}`), like a swinging fixture, whose gentle swing moves slower than Rapier puts bodies to sleep at, which would stop it dead mid-swing.
 * Laid to rest, it is back in the pose it was made in, still, and asleep from its next step on, costing the physics nothing, until something touches it: right after its first step, and whenever its room drops out of the rooms the player’s whereabouts keep on, see {@link RestlessBody.layToRestOutside}.
 */
export default class RestlessBody {
  /** every restless body there is */
  static all(): ReadonlyArray<RestlessBody> {
    return [...restless]
  }

  /** Lays every restless body to rest that is awake in a room other than those with the ids. Bodies of no room stay as they are. */
  static layToRestOutside(rooms: ReadonlyArray<string>) {
    for (const body of restless) {
      if (body.room !== undefined && !rooms.includes(body.room) && !body.body.isSleeping()) {
        body.layToRest()
      }
    }
  }

  readonly body: RigidBody
  /** the id of the room it belongs to, or undefined for a body of no room, which is never laid to rest by its room */
  readonly room: string | undefined
  /** what draws it, which react-three-rapier leaves where it was last drawn while the body sleeps */
  private readonly object: Object3D
  private readonly position: Vector3
  private readonly quaternion: Quaternion
  private readonly rotation: Rotation
  /** whether it was put back into its pose and falls asleep after the next step */
  private settling = false
  private readonly translation: Vector

  /** Takes the body’s pose, and that of the object drawing it, as the pose it rests in; make it before the body’s first step. */
  constructor(body: RigidBody, object: Object3D, room?: string) {
    this.body = body
    this.object = object
    this.room = room
    this.translation = body.translation()
    this.rotation = body.rotation()
    this.position = object.position.clone()
    this.quaternion = object.quaternion.clone()
    restless.add(this)
  }

  /** Puts it to sleep once its colliders followed it back into its pose after {@link RestlessBody.layToRest}; call it after every physics step. */
  afterStep() {
    if (!this.settling) {
      return
    }
    this.settling = false
    this.body.setLinvel(still, false)
    this.body.setAngvel(still, false)
    this.body.sleep()
  }

  dispose() {
    restless.delete(this)
  }

  /**
   * Puts it back into the pose it rests in, still, drawn there, and to sleep after the next step, see {@link RestlessBody.afterStep}.
   * Put to sleep right away, its colliders moving in that step can wake it again for good, as the Lobby chandeliers’ do near the mesh of the vault over them.
   */
  layToRest() {
    const {body} = this
    body.setTranslation(this.translation, false)
    body.setRotation(this.rotation, false)
    body.setLinvel(still, false)
    body.setAngvel(still, false)
    this.object.position.copy(this.position)
    this.object.quaternion.copy(this.quaternion)
    this.settling = true
  }
}
