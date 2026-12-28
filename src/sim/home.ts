import * as THREE from 'three'
import { C, ball, box, clamp, cylinder, ease, group, lamp, tag, toward, wrap } from './parts.ts'
import { Mover, type Circle } from './mover.ts'
import type { Sim, WordId } from './types.ts'

const CLOTHES = [[-3.9, -0.5], [1.6, -1], [-1, 3.9], [1.9, 1.7], [-1.1, -1.2], [4.9, 1.2]]
const BASKET = { x: 4.5, z: 3.7 }
const FURNITURE: Circle[] = [
  [-2.7, -3, 1.35], [-5.4, -3.6, 1.1], [-5.4, -2.2, 1.1], [3.7, -3.6, 1.9],
  [-5.2, 2, 1.1], [-5.2, 3.2, 1.1], [5.4, -0.9, 0.7], [BASKET.x, BASKET.z, 0.85],
]
const REACH = 1.25
/** Seconds to bend down, take or drop, and stand up again. */
const BEND = 1.3
/** Length of a thigh or shin, of an upper arm or forearm, and of one step. */
const LEG = 0.42
const ARM = 0.37
const STEP = 0.66
const ANKLE = 0.1
const HIP = 0.85
const SHOULDER = 0.76
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function makeHome(): Sim {
  const wood = 0xd9b48a
  const floor = tag('ground', group([0, 0, 0],
    box(12, 0.3, 10, wood, [0, -0.15, 0]),
    box(6.3, 0.02, 5, C.white, [-2.85, 0.01, -2.5]),
    cylinder(1.75, 1.75, 0.03, C.dark, [-3.1, 0.02, 2.6], 64),
    box(12.2, 2.6, 0.2, C.white, [0, 1.15, -5.1]), box(0.2, 2.6, 10.2, C.grey, [-6.1, 1.15, 0])))
  const plant = tag('life', group([5.4, 0, -0.9],
    cylinder(0.25, 0.2, 0.4, C.white, [0, 0.2, 0]), ball(0.45, 0x4e7a51, [0, 0.8, 0]), ball(0.3, 0x4e7a51, [0, 1.25, 0])))
  const root = group([0, 0, 0], floor, plant,
    // Kitchen
    box(0.9, 1, 2.9, C.dark, [-5.5, 0.5, -2.5]), box(1, 0.08, 3, C.white, [-5.5, 1.04, -2.5]),
    // Fridge: freezer door on top, two handles, a shopping list and its magnet
    box(0.95, 2.1, 0.8, C.orange, [-5.5, 1.05, -4.5]), box(0.02, 0.035, 0.7, C.black, [-5.02, 1.45, -4.5]),
    box(0.07, 0.3, 0.05, C.white, [-5, 1.68, -4.22]), box(0.07, 0.6, 0.05, C.white, [-5, 1.05, -4.22]),
    box(0.02, 0.26, 0.2, C.white, [-5.02, 1.18, -4.62]), box(0.04, 0.06, 0.06, C.black, [-5.01, 1.29, -4.62]),
    cylinder(0.85, 0.85, 0.1, wood, [-2.7, 0.95, -3]), cylinder(0.1, 0.3, 0.9, C.dark, [-2.7, 0.45, -3]), cylinder(0.14, 0.1, 0.2, C.orange, [-2.5, 1.1, -3.1]),
    // Bedroom
    box(2.2, 0.45, 2.7, wood, [3.7, 0.25, -3.6]), box(2.1, 0.3, 2.5, C.white, [3.7, 0.6, -3.65]),
    box(2.14, 0.34, 1.6, C.orange, [3.7, 0.61, -3.1]), box(0.8, 0.2, 0.45, C.grey, [3.2, 0.85, -4.6]), box(0.8, 0.2, 0.45, C.grey, [4.2, 0.85, -4.6]),
    // Living room
    box(1, 0.5, 2.6, C.orange, [-5.2, 0.3, 2.6]), box(0.3, 1.1, 2.6, C.orange, [-5.75, 0.6, 2.6]),
    tag('helper', cylinder(0.5, 0.4, 0.75, C.white, [BASKET.x, 0.38, BASKET.z])))
  const pile = tag('done', cylinder(0.42, 0.42, 0.2, C.orange, [BASKET.x, 0.7, BASKET.z]))
  root.add(pile)

  const clothes = CLOTHES.map(([x, z], i) => {
    const mesh = group([x, 0.08, z], box(0.36, 0.13, 0.16, i % 2 ? C.orange : C.black), box(0.15, 0.13, 0.38, i % 2 ? C.orange : C.black, [0.12, 0, 0.12]))
    mesh.rotation.y = i * 1.3
    root.add(tag('target', mesh))
    return { x, z, mesh, done: false }
  })

  // Humanoid, facing +x. Knees, elbows, wrists: every joint is worked out from where the feet and hands go.
  const makeLeg = (z: number) => {
    const foot = group([0, -LEG, 0], box(0.36, 0.12, 0.23, C.black, [0.07, -0.04, 0]))
    const knee = group([0, -LEG, 0], ball(0.115, C.dark), box(0.18, LEG, 0.18, C.white, [0, -LEG / 2, 0]), foot)
    return { hip: group([0, 0, z], box(0.21, LEG, 0.21, C.white, [0, -LEG / 2, 0]), knee), knee, foot }
  }
  const makeArm = (z: number) => {
    const elbow = group([0, -ARM, 0], ball(0.085, C.dark), box(0.13, ARM, 0.13, C.white, [0, -ARM / 2, 0]), ball(0.105, C.black, [0, -ARM - 0.02, 0]))
    return { shoulder: group([0, SHOULDER, z], ball(0.12, C.dark), box(0.15, ARM, 0.15, C.white, [0, -ARM / 2, 0]), elbow), elbow, side: Math.sign(z) }
  }
  const legs = [-0.17, 0.17].map(makeLeg)
  const arms = [-0.43, 0.43].map(makeArm)
  const head = group([0, 1.1, 0], box(0.42, 0.4, 0.44, C.white), box(0.04, 0.2, 0.36, C.black, [0.21, 0.02, 0]))
  const torso = group([0, 0, 0],
    box(0.42, 0.7, 0.66, C.orange, [0, 0.46, 0]), cylinder(0.08, 0.08, 0.16, C.dark, [0, 0.86, 0]), head, ...arms.map((a) => a.shoulder))
  const pelvis = group([0, HIP, 0], box(0.36, 0.2, 0.5, C.dark, [0, 0.03, 0]), torso, ...legs.map((l) => l.hip))
  const robot = tag('robot', group([0, 0, 0], pelvis))
  root.add(robot)

  function poseLeg({ hip, knee, foot }: (typeof legs)[number], x: number, y: number, tilt: number) {
    const [dx, dy] = [x - pelvis.position.x, y - pelvis.position.y]
    const fold = Math.acos(clamp(Math.hypot(dx, dy) / (2 * LEG), 0, 1))
    const aim = Math.atan2(dx, -dy)
    hip.rotation.z = aim + fold
    knee.rotation.z = -2 * fold
    foot.rotation.z = fold - aim + tilt
  }
  /** Brings both hands to a point ahead of the robot, as far as the arms go. Returns where they end up. */
  const hands = { x: 0, y: 0 }
  function poseArms(x: number, y: number, pitch: number, held: number, swing: number, pace: number) {
    const [sx, sy] = [pelvis.position.x + Math.sin(pitch) * SHOULDER, pelvis.position.y + Math.cos(pitch) * SHOULDER]
    const far = Math.hypot(x - sx, y - sy)
    const d = Math.min(far, ARM * 2 - 0.01)
    const fold = Math.acos(d / (2 * ARM))
    const aim = Math.atan2(x - sx, sy - y)
    hands.x = sx + ((x - sx) * d) / far
    hands.y = sy + ((y - sy) * d) / far
    for (const { shoulder, elbow, side } of arms) {
      shoulder.rotation.z = mix(side * swing * 0.55 * pace, aim - fold + pitch, held)
      elbow.rotation.z = mix(0.2 + 0.35 * pace, 2 * fold, held)
      shoulder.rotation.x = side * 0.36 * held
    }
  }

  const mover = new Mover({ limitX: 5.5, limitZ: 4.6, speed: 1.45, turn: 2.6, obstacles: FURNITURE })
  mover.x = 1
  mover.z = 0.4
  let time = 0
  let phase = 0
  let steps = 0
  let walked = 0
  let stride = 0
  let lift = 0
  let reaching = 0
  let hold = 0
  let look = 0
  let rest = 0
  type Garment = (typeof clothes)[number]
  let carried: Garment | null = null
  /** What the robot is bending towards. */
  let spot = BASKET as { x: number; z: number }
  /** How the garment still has to slide and turn to sit in the hands. */
  const off = new THREE.Vector3()
  let twist = 0
  const falling: { garment: Garment; from: THREE.Vector3; t: number }[] = []

  const room = (): WordId => (mover.z >= 0 ? 'living' : mover.x < 0.3 ? 'kitchen' : 'bedroom')

  const lamps = [lamp([-2.7, 2.5, -2.8], 13, 6.5), lamp([-4.4, 2.3, 2.6], 11, 6.5), lamp([3.7, 2.4, -3], 11, 6.5), lamp([3, 2.8, 2.4], 8, 6)]
  root.add(...lamps)

  return {
    root, lamps, center: [0, 1.15, 0], view: [16.4, 12],
    update(dt, input, auto) {
      time += dt
      let { turn, drive, act } = input
      const nearest = clothes.filter((c) => !c.done && c !== carried)
        .sort((a, b) => mover.away(a.x, a.z) - mover.away(b.x, b.z))[0]
      const goal = carried ? BASKET : nearest
      if (auto) {
        turn = drive = 0
        act = false
        if (goal) {
          ;({ turn, drive } = mover.steer(goal.x, goal.z))
          act = mover.away(goal.x, goal.z) < (carried ? 1.05 : 0.9) && Math.abs(turn) < 0.3
        }
      }
      if (act && reaching <= 0 && goal && mover.away(goal.x, goal.z) < REACH) { reaching = BEND; spot = goal }
      let grabs = false
      if (reaching > 0) {
        turn = mover.steer(spot.x, spot.z).turn
        drive = 0
        const before = reaching
        reaching -= dt
        // Halfway through, the hands close or open.
        grabs = before > BEND * 0.5 && reaching <= BEND * 0.5
      }
      mover.step(dt, turn, drive)
      if (clothes.every((c) => c.done) && (rest += dt) > 3) {
        rest = 0
        for (const c of clothes) { c.done = false; c.mesh.visible = true; c.mesh.position.set(c.x, 0.08, c.z); tag('target', c.mesh) }
      }

      // Walking. Feet on the ground stay put: the phase follows the distance, not the clock.
      const moved = (mover.distance - walked) * Math.sign(mover.speed)
      walked = mover.distance
      const old = phase
      phase += (moved * Math.PI) / STEP + Math.abs(mover.spin) * dt * 1.7
      steps += Math.abs(Math.floor(phase / Math.PI) - Math.floor(old / Math.PI))
      stride = toward(stride, clamp(Math.abs(mover.speed) / 0.5, 0, 1), dt * 4)
      lift = toward(lift, clamp(Math.abs(mover.speed) / 0.5 + Math.abs(mover.spin) * 0.5, 0, 1), dt * 5)

      // Bending: knees first, then the back. Less for the basket than for the floor.
      const t = 1 - reaching / BEND
      const down = reaching > 0 ? ease(t / 0.42) * (1 - ease((t - 0.58) / 0.42)) : 0
      const toBasket = spot === BASKET
      const pitch = down * (toBasket ? 0.4 : 1.15) + 0.05 * stride
      pelvis.position.x = -down * (toBasket ? 0.04 : 0.14)
      pelvis.position.y = HIP - down * (toBasket ? 0.06 : 0.43) - 0.018 * lift * Math.cos(phase * 2)
      torso.rotation.z = -pitch
      torso.rotation.y = -Math.cos(phase) * 0.1 * stride * (1 - hold)
      legs.forEach((leg, i) => {
        const p = (((phase + i * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
        const air = p > Math.PI ? p / Math.PI - 1 : 0
        const x = (air ? ease(air) - 0.5 : 0.5 - p / Math.PI) * STEP * stride
        poseLeg(leg, x, ANKLE + Math.sin(air * Math.PI) * 0.14 * lift, -Math.sin(air * Math.PI) * (1 - air) * 0.9 * stride)
      })

      hold = toward(hold, carried || reaching > 0 ? 1 : 0, dt * 4)
      const away = Math.min(mover.away(spot.x, spot.z), 0.92)
      poseArms(mix(0.46, toBasket ? away - 0.05 : away, down), mix(1.08, toBasket ? 0.98 : 0.13, down), pitch, ease(hold), Math.cos(phase), stride)

      // The head looks at what comes next, and glances around on the way.
      const aim = goal ? wrap(Math.atan2(mover.z - goal.z, goal.x - mover.x) - mover.heading) : 0
      look += (clamp(aim, -0.9, 0.9) + Math.sin(time * 0.9) * 0.45 * stride - look) * Math.min(1, dt * 4)
      head.rotation.set(0, look, -0.12 - down * 0.2, 'YXZ')

      robot.position.set(mover.x, 0, mover.z)
      robot.rotation.y = mover.heading
      const [fx, fz] = [Math.cos(mover.heading), -Math.sin(mover.heading)]
      const palm = new THREE.Vector3(mover.x + fx * hands.x, hands.y, mover.z + fz * hands.x)
      if (grabs && carried) {
        falling.push({ garment: carried, from: carried.mesh.position.clone(), t: 0 })
        carried.done = true
        tag('done', carried.mesh)
        carried = null
      } else if (grabs && nearest) {
        carried = nearest
        off.copy(carried.mesh.position).sub(palm)
        twist = carried.mesh.rotation.y - mover.heading
      }
      if (carried) {
        off.multiplyScalar(Math.exp(-dt * 10))
        carried.mesh.position.copy(palm).add(off)
        carried.mesh.rotation.y = mover.heading + twist
      }
      for (const drop of [...falling]) {
        drop.t += dt / 0.35
        const { mesh } = drop.garment
        mesh.position.set(mix(drop.from.x, BASKET.x, drop.t), mix(drop.from.y, 0.6, drop.t * drop.t), mix(drop.from.z, BASKET.z, drop.t))
        if (drop.t >= 1) { mesh.visible = false; falling.splice(falling.indexOf(drop), 1) }
      }
      const done = clothes.filter((c) => c.done).length - falling.length
      pile.visible = done > 0
      pile.position.y = 0.5 + done * 0.06
    },
    gaze: () => ({ x: mover.x, z: mover.z, yaw: mover.heading + look }),
    metrics: (auto) => [
      { id: 'laundry', value: clothes.filter((c) => c.done).length, of: clothes.length },
      { id: 'room', value: room() },
      { id: 'steps', value: steps },
      { id: 'carrying', value: carried ? 'yes' : 'no' },
      { id: 'status', value: !auto ? 'manual' : reaching > 0 ? 'tidying' : 'walking' },
    ],
  }
}
