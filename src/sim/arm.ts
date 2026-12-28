import * as THREE from 'three'
import { C, box, clamp, cylinder, group, solid, toward } from './parts.ts'
import type { Input, Sim } from './types.ts'

const UPPER = 2.2
const FORE = 2
const HAND = 0.7
const SHOULDER = 1
const HOVER = 2.15
const BELT = { z: -2.6, start: -5.6, end: 0, top: 1.18 }
const CART = { x: 2.9, z: 0.7 }
const SLOTS = [-1.5, -0.95, -0.4].flatMap((x) => [-0.36, 0.36].map((z) => [x, z]))
/** Distance from the gripper tip down to the middle of what it holds. */
const HANG = 0.26

interface Item { mesh: THREE.Object3D; state: 'belt' | 'held' | 'cart' | 'loose' }

export function makeArm(): Sim {
  const root = group([0, 0, 0])
  root.add(box(14.4, 0.3, 7.4, C.grey, [0.9, -0.15, 0]))

  // Conveyor
  const slats: THREE.Object3D[] = []
  root.add(box(6.6, 0.22, 1.1, C.dark, [-2.6, 0.78, BELT.z]))
  for (const x of [-5.4, -2.6, 0.2]) root.add(box(0.2, 0.68, 0.9, C.white, [x, 0.34, BELT.z]))
  for (let i = 0; i < 13; i++) {
    const slat = box(0.07, 0.03, 1, C.grey, [0, 0.9, BELT.z])
    slats.push(slat)
    root.add(slat)
  }

  // Cart. The bed tips around its far edge.
  const bed = group([0.95, 0.6, 0],
    box(1.9, 0.12, 1.6, C.orange, [-0.95, 0, 0]),
    box(1.9, 0.35, 0.08, C.orange, [-0.95, 0.2, -0.78]),
    box(1.9, 0.35, 0.08, C.orange, [-0.95, 0.2, 0.78]),
    box(0.08, 0.35, 1.6, C.orange, [-1.9, 0.2, 0]))
  const cart = group([CART.x, 0, CART.z], bed, box(1.6, 0.22, 1.2, C.dark, [0, 0.38, 0]))
  for (const x of [-0.6, 0.6]) for (const z of [-0.65, 0.65]) {
    const wheel = cylinder(0.24, 0.24, 0.14, C.black, [x, 0.24, z])
    wheel.rotation.x = Math.PI / 2
    cart.add(wheel)
  }
  root.add(cart)
  root.add(
    box(1.3, 0.1, 2, C.dark, [7.1, 0.05, CART.z]),
    box(0.1, 0.9, 2, C.white, [7.75, 0.45, CART.z]),
    box(1.3, 0.9, 0.1, C.white, [7.1, 0.45, CART.z - 1]),
    box(1.3, 0.5, 0.1, C.white, [7.1, 0.25, CART.z + 1]),
  )

  // Robot
  const fingers = [box(0.08, 0.34, 0.2, C.black), box(0.08, 0.34, 0.2, C.black)]
  const wrist = group([FORE, 0, 0],
    cylinder(0.16, 0.16, 0.36, C.white, [0, -0.18, 0]),
    box(0.62, 0.1, 0.26, C.dark, [0, -0.38, 0]), ...fingers)
  const joint = (r: number, w: number, color: number) => {
    const c = cylinder(r, r, w, color)
    c.rotation.x = Math.PI / 2
    return c
  }
  const elbow = group([UPPER, 0, 0], joint(0.27, 0.56, C.dark), box(FORE, 0.28, 0.28, C.white, [FORE / 2, 0, 0]), wrist)
  const shoulder = group([0, SHOULDER, 0], joint(0.36, 0.7, C.dark), box(UPPER, 0.4, 0.4, C.orange, [UPPER / 2, 0, 0]), elbow)
  const base = group([0, 0, 0], cylinder(0.5, 0.62, 0.7, C.orange, [0, 0.45, 0]), shoulder)
  root.add(cylinder(0.85, 0.95, 0.2, C.dark, [0, 0.1, 0]), base)

  // Gripper position, in cylindrical coordinates around the base
  let theta = 0.9
  let reach = 2.6
  let height = HOVER
  let grip = 1
  let held: Item | null = null
  let items: Item[] = []
  let sorted = 0
  let spawned = 0
  let travel = 0
  let dumping = -1

  const tip = () => new THREE.Vector3(reach * Math.cos(theta), height, -reach * Math.sin(theta))
  const inCart = () => items.filter((i) => i.state === 'cart')

  function spawn() {
    const n = spawned++
    const color = [C.orange, C.white, C.black, C.white][n % 4]
    const mesh = n % 3 === 0 ? box(0.5, 0.5, 0.5, color)
      : n % 3 === 1 ? cylinder(0.27, 0.27, 0.5, color)
        : solid(new THREE.ConeGeometry(0.32, 0.5, 6), color)
    mesh.position.set(BELT.start, BELT.top, BELT.z)
    root.add(mesh)
    items.push({ mesh, state: 'belt' })
  }
  function remove(item: Item) {
    item.mesh.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose() })
    item.mesh.removeFromParent()
    items = items.filter((i) => i !== item)
  }

  function grab() {
    const at = tip()
    const near = items.find((i) => (i.state === 'belt' || i.state === 'loose')
      && Math.hypot(i.mesh.position.x - at.x, i.mesh.position.z - at.z) < 0.45
      && Math.abs(i.mesh.position.y + HANG - at.y) < 0.4)
    if (!near) return
    near.state = 'held'
    held = near
  }
  function release() {
    if (!held) return
    const at = tip()
    const load = inCart().length
    const overCart = dumping < 0 && Math.abs(at.x - CART.x) < 1.1 && Math.abs(at.z - CART.z) < 0.9
    if (overCart && load < SLOTS.length) {
      const [x, z] = SLOTS[load]
      bed.add(held.mesh)
      held.mesh.position.set(x, 0.32, z)
      held.state = 'cart'
      sorted++
      if (load + 1 === SLOTS.length) dumping = 0
    } else {
      held.state = 'loose'
      const loose = items.filter((i) => i.state === 'loose')
      if (loose.length > 5) remove(loose[0])
    }
    held = null
  }

  /** Lifts, swings over, then comes down. True once it has arrived. */
  function goTo(x: number, z: number, y: number, dt: number) {
    const goalTheta = Math.atan2(-z, x)
    const goalReach = Math.hypot(x, z)
    const aligned = Math.abs(goalTheta - theta) < 0.01 && Math.abs(goalReach - reach) < 0.02
    if (!aligned) {
      height = toward(height, HOVER, dt * 3)
      if (height > HOVER - 0.1) {
        theta = toward(theta, goalTheta, dt * 1.9)
        reach = toward(reach, goalReach, dt * 1.9)
      }
      return false
    }
    height = toward(height, y, dt * 2.4)
    return Math.abs(height - y) < 0.01
  }

  function autopilot(dt: number) {
    if (held) {
      const [x, z] = SLOTS[Math.min(inCart().length, SLOTS.length - 1)]
      if (dumping >= 0) { goTo(CART.x, CART.z, HOVER, dt); return }
      if (goTo(CART.x + 0.95 + x, CART.z + z, 0.92 + HANG, dt)) release()
      return
    }
    const ready = items.some((i) => i.state === 'belt' && i.mesh.position.x > BELT.end - 0.01)
    if (goTo(BELT.end, BELT.z, ready ? BELT.top + HANG : HOVER, dt) && ready) grab()
  }

  function moveBelt(dt: number) {
    let limit = BELT.end
    let moving = false
    let last = Infinity
    for (const item of items) {
      if (item.state !== 'belt') continue
      const p = item.mesh.position
      const next = Math.min(limit, p.x + dt * 1.3)
      if (next > p.x) moving = true
      p.x = Math.max(p.x, next)
      limit = p.x - 1.1
      last = p.x
    }
    if (last === Infinity || last > BELT.start + 1.3) spawn()
    if (moving) travel += dt * 1.3
    slats.forEach((slat, i) => { slat.position.x = -5.8 + ((i * 0.5 + travel) % 6.4) })
  }

  /** The full cart drives off, tips its load into the bin and comes back. */
  function moveCart(dt: number) {
    if (dumping < 0) return
    dumping += dt
    const t = dumping
    const out = t < 3.6 ? clamp(t / 1.5, 0, 1) : 1 - clamp((t - 3.6) / 1.5, 0, 1)
    cart.position.x = CART.x + 2.3 * out * out * (3 - 2 * out)
    bed.rotation.z = -1.05 * (t < 3 ? clamp((t - 1.5) / 0.7, 0, 1) : 1 - clamp((t - 3) / 0.6, 0, 1))
    if (t > 1.9) for (const item of inCart()) {
      item.mesh.position.x += dt * 2.6
      if (item.mesh.position.x > 0.75) remove(item)
    }
    if (t > 5.1 && inCart().length === 0) { dumping = -1; bed.rotation.z = 0; cart.position.x = CART.x }
  }

  function pose() {
    const dy = height + HAND - SHOULDER
    const d = clamp(Math.hypot(reach, dy), 0.4, UPPER + FORE - 0.01)
    const lift = Math.atan2(dy, reach) + Math.acos(clamp((UPPER ** 2 + d ** 2 - FORE ** 2) / (2 * UPPER * d), -1, 1))
    const bend = Math.acos(clamp((UPPER ** 2 + FORE ** 2 - d ** 2) / (2 * UPPER * FORE), -1, 1)) - Math.PI
    base.rotation.y = theta
    shoulder.rotation.z = lift
    elbow.rotation.z = bend
    wrist.rotation.z = -lift - bend
    fingers[0].position.set(-0.2 - grip * 0.12, -0.57, 0)
    fingers[1].position.set(0.2 + grip * 0.12, -0.57, 0)
  }

  function update(dt: number, input: Input, auto: boolean) {
    moveBelt(dt)
    moveCart(dt)
    if (auto) autopilot(dt)
    else {
      theta = clamp(theta - input.turn * dt * 1.3, -Math.PI, Math.PI)
      reach = clamp(reach + input.drive * dt * 1.6, 1.3, 3.7)
      height = clamp(height + input.lift * dt * 1.6, 0.5, 2.4)
      if (input.act) { if (held) release(); else grab() }
    }
    grip = toward(grip, held ? 0.45 : 1, dt * 5)
    const at = tip()
    for (const item of items) {
      if (item.state === 'held') item.mesh.position.set(at.x, at.y - HANG, at.z)
      if (item.state === 'loose') item.mesh.position.y = Math.max(0.25, item.mesh.position.y - dt * 5)
    }
    pose()
  }
  for (let i = 0; i < 260; i++) moveBelt(1 / 60)
  pose()

  return {
    root, background: 0xe7e9e7, center: [0.9, 0.55, 0], view: [15.9, 10.8], update,
    metrics: (auto) => [
      { id: 'sorted', value: sorted },
      { id: 'load', value: inCart().length, of: SLOTS.length },
      { id: 'angle', value: (theta * 180) / Math.PI, unit: '°' },
      { id: 'reach', value: reach, unit: ' m' },
      { id: 'status', value: !auto ? 'manual' : dumping >= 0 ? 'emptying' : held ? 'placing' : 'picking' },
    ],
  }
}
