import type * as THREE from 'three'
import { C, ball, box, cylinder, group, toward } from './parts.ts'
import { Mover, type Circle } from './mover.ts'
import type { Sim, WordId } from './types.ts'

const CLOTHES = [[-3.9, -0.5], [1.6, -1], [-1, 3.9], [1.9, 1.7], [-1.1, -1.2], [4.9, 1.2]]
const BASKET = { x: 4.5, z: 3.7 }
const FURNITURE: Circle[] = [
  [-2.7, -3, 1.35], [-5.4, -3.6, 1.1], [-5.4, -2.2, 1.1], [3.7, -3.6, 1.9],
  [0.3, -4.6, 0.6], [0.3, -3.7, 0.6], [0.3, -2.9, 0.6],
  [-5.2, 2, 1.1], [-5.2, 3.2, 1.1], [-3, 2.6, 1.05], [5.4, -0.9, 0.7], [BASKET.x, BASKET.z, 0.85],
]
const REACH = 1.25

export function makeHome(): Sim {
  const wood = 0xd9b48a
  const root = group([0, 0, 0],
    box(12, 0.3, 10, wood, [0, -0.15, 0]),
    box(6.3, 0.02, 5, C.white, [-2.85, 0.01, -2.5]),
    box(12.2, 2.6, 0.2, C.white, [0, 1.15, -5.1]), box(0.2, 2.6, 10.2, C.grey, [-6.1, 1.15, 0]),
    box(0.16, 1.5, 2.6, C.grey, [0.3, 0.75, -3.7]),
    // Kitchen
    box(0.9, 1, 2.9, C.dark, [-5.5, 0.5, -2.5]), box(1, 0.08, 3, C.white, [-5.5, 1.04, -2.5]), box(0.95, 2.1, 0.8, C.orange, [-5.5, 1.05, -4.5]),
    cylinder(0.85, 0.85, 0.1, wood, [-2.7, 0.95, -3]), cylinder(0.1, 0.3, 0.9, C.dark, [-2.7, 0.45, -3]), cylinder(0.14, 0.1, 0.2, C.orange, [-2.5, 1.1, -3.1]),
    // Bedroom
    box(2.2, 0.45, 2.7, wood, [3.7, 0.25, -3.6]), box(2.1, 0.3, 2.6, C.white, [3.7, 0.6, -3.6]),
    box(2.14, 0.34, 1.6, C.orange, [3.7, 0.61, -3.1]), box(0.8, 0.2, 0.45, C.grey, [3.2, 0.85, -4.6]), box(0.8, 0.2, 0.45, C.grey, [4.2, 0.85, -4.6]),
    // Living room
    box(3.6, 0.03, 3.2, C.dark, [-3.1, 0.02, 2.6]), box(1, 0.5, 2.6, C.orange, [-5.2, 0.3, 2.6]), box(0.3, 1.1, 2.6, C.orange, [-5.75, 0.6, 2.6]),
    box(0.9, 0.1, 1.3, C.white, [-3, 0.45, 2.6]), box(0.6, 0.4, 0.9, C.black, [-3, 0.2, 2.6]),
    cylinder(0.25, 0.2, 0.4, C.white, [5.4, 0.2, -0.9]), ball(0.45, 0x4e7a51, [5.4, 0.8, -0.9]), ball(0.3, 0x4e7a51, [5.3, 1.25, -0.8]),
    cylinder(0.5, 0.4, 0.75, C.white, [BASKET.x, 0.38, BASKET.z], 10))
  const pile = cylinder(0.42, 0.42, 0.2, C.orange, [BASKET.x, 0.7, BASKET.z], 8)
  root.add(pile)

  const clothes = CLOTHES.map(([x, z], i) => {
    const mesh = group([x, 0.08, z], box(0.36, 0.13, 0.16, i % 2 ? C.orange : C.black), box(0.15, 0.13, 0.38, i % 2 ? C.orange : C.black, [0.12, 0, 0.12]))
    mesh.rotation.y = i * 1.3
    root.add(mesh)
    return { x, z, mesh, done: false }
  })

  // Humanoid, facing +x
  const limb = (y: number, z: number, length: number, width: number, end: THREE.Object3D) =>
    group([0, y, z], box(width, length, width, C.white, [0, -length / 2, 0]), end)
  const legs = [-0.17, 0.17].map((z) => limb(0.86, z, 0.76, 0.2, box(0.36, 0.12, 0.24, C.black, [0.07, -0.8, 0])))
  const arms = [-0.43, 0.43].map((z) => limb(1.62, z, 0.7, 0.15, ball(0.11, C.black, [0, -0.76, 0])))
  const upper = group([0, 0, 0],
    box(0.42, 0.72, 0.66, C.orange, [0, 1.3, 0]), box(0.36, 0.16, 0.5, C.dark, [0, 0.9, 0]),
    cylinder(0.08, 0.08, 0.14, C.dark, [0, 1.72, 0], 8),
    box(0.42, 0.4, 0.44, C.white, [0, 1.97, 0]), box(0.04, 0.2, 0.36, C.black, [0.21, 1.99, 0]), ...arms)
  const robot = group([0, 0, 0], upper, ...legs)
  root.add(robot)

  const mover = new Mover({ limitX: 5.5, limitZ: 4.6, speed: 1.7, turn: 2.6, obstacles: FURNITURE })
  mover.x = 1
  mover.z = 0.4
  let phase = 0
  let steps = 0
  let bend = 0
  let reaching = 0
  let hold = 0
  let rest = 0
  let carried: (typeof clothes)[number] | null = null

  const room = (): WordId => (mover.z >= 0 ? 'living' : mover.x < 0.3 ? 'kitchen' : 'bedroom')

  return {
    root, background: 0xe7e9e7, center: [0, 1.15, 0], view: [16.4, 12],
    update(dt, input, auto) {
      let { turn, drive, act } = input
      const nearest = clothes.filter((c) => !c.done && c !== carried)
        .sort((a, b) => mover.away(a.x, a.z) - mover.away(b.x, b.z))[0]
      const goal = carried ? BASKET : nearest
      if (auto) {
        turn = drive = 0
        act = false
        if (goal) {
          ;({ turn, drive } = mover.steer(goal.x, goal.z))
          act = mover.away(goal.x, goal.z) < REACH - 0.2 && Math.abs(turn) < 0.6
        }
      }
      if (act && reaching <= 0 && goal && mover.away(goal.x, goal.z) < REACH) reaching = 0.9
      if (reaching > 0) {
        turn = drive = 0
        const before = reaching
        reaching -= dt
        // Halfway down, the hands close or open.
        if (before > 0.45 && reaching <= 0.45) {
          if (carried) { carried.done = true; carried.mesh.visible = false; carried = null }
          else if (nearest) carried = nearest
        }
      }
      mover.step(dt, turn, drive)
      if (clothes.every((c) => c.done) && (rest += dt) > 3) {
        rest = 0
        for (const c of clothes) { c.done = false; c.mesh.visible = true; c.mesh.position.set(c.x, 0.08, c.z) }
      }
      const pace = Math.max(Math.abs(mover.speed) / 1.7, Math.abs(turn) * 0.4)
      const old = phase
      phase += dt * 7.5 * pace
      steps += Math.floor(phase / Math.PI) - Math.floor(old / Math.PI)
      const swing = Math.sin(phase) * 0.6 * Math.min(1, pace)
      bend = toward(bend, reaching > 0.3 ? 0.75 : 0, dt * 3.4)
      hold = toward(hold, carried || reaching > 0 ? 1.35 : 0, dt * 5)
      robot.position.set(mover.x, Math.abs(Math.cos(phase)) * 0.05 * pace, mover.z)
      robot.rotation.y = mover.heading
      upper.rotation.z = -bend
      upper.position.set(-bend * 0.1, -bend * 0.12, 0)
      legs[0].rotation.z = swing
      legs[1].rotation.z = -swing
      arms[0].rotation.z = hold - swing * (1 - hold / 1.35)
      arms[1].rotation.z = hold + swing * (1 - hold / 1.35)
      if (carried) {
        const out = 0.75 + bend * 0.2
        carried.mesh.position.set(mover.x + Math.cos(mover.heading) * out, 1.45 - bend * 0.9, mover.z - Math.sin(mover.heading) * out)
      }
      const done = clothes.filter((c) => c.done).length
      pile.visible = done > 0
      pile.position.y = 0.5 + done * 0.06
    },
    metrics: (auto) => [
      { id: 'laundry', value: clothes.filter((c) => c.done).length, of: clothes.length },
      { id: 'room', value: room() },
      { id: 'steps', value: steps },
      { id: 'carrying', value: carried ? 'yes' : 'no' },
      { id: 'status', value: !auto ? 'manual' : reaching > 0 ? 'tidying' : 'walking' },
    ],
  }
}
