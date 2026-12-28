import * as THREE from 'three'
import { C, GLOW_LAYER, Motor, box, clamp, cylinder, ease, freeGeometry, group, lamp as makeLamp, mat, solid, tag, toward } from './parts.ts'
import type { Input, Sim } from './types.ts'

const UPPER = 2.2
const FORE = 2
const HAND = 0.7
const SHOULDER = 1
const HOVER = 2
/** Floor edges along the belt and the cart lane. */
const EDGE = { left: -6.3, right: 8.1 }
const MIDDLE = (EDGE.left + EDGE.right) / 2
const BELT = { z: -2.6, start: -5.85, pick: 0, end: 7.65, top: 1.18, gap: 1.4, speed: 1.3 }
/** Carts come out of the shed, stop by the arm, then leave through the far tunnel. */
const LANE = { z: 2.4, from: -5.2, wait: -3.57, stop: 1.2, to: 6.9 }
/** Deep enough to hide a whole cart at the back: the camera only sees in through the exit. */
const SHED = { left: EDGE.left, exit: -2.5, back: 1.35, front: 3.45, roof: 1.67 }
const SWAP = 3.6
/** The waiting cart sets off this long after the full one. */
const FOLLOW = 0.5
/** Seconds for an empty cart to roll from the back of the shed to its exit. */
const FEED = 2.4
const CAMERA = -3.4
const SLOTS = [-0.58, 0, 0.58].flatMap((x) => [-0.33, 0.33].map((z) => [x, z]))
const CARDBOARD = 0xe0b884
/** Distance from the gripper tip down to the middle of what it holds. */
const HANG = 0.02
const WHEEL = 0.24
/** Pause while the jaws open or close. */
const JAWS = 0.28

/** `half` is half its width, `off` how far it still has to slide into place. */
interface Item { mesh: THREE.Object3D; cone: boolean; half: number; off: THREE.Vector3; rest: THREE.Vector3; fall: number; state: 'belt' | 'held' | 'cart' | 'loose' }

/** A box open at the bottom and on one side, big enough to hide what goes in. */
function tunnel(x: number, z: number, [w, h, d]: [number, number, number], opening: 1 | -1, floor = 0) {
  return group([x, floor, z],
    box(w, 0.14, d, C.white, [0, h, 0]),
    box(w, h, 0.12, C.white, [0, h / 2, d / 2 - 0.06]),
    box(w, h, 0.12, C.white, [0, h / 2, 0.06 - d / 2]),
    box(0.12, h, d, C.white, [-opening * (w / 2 - 0.06), h / 2, 0]),
    box(0.16, 0.2, d + 0.06, C.orange, [opening * (w / 2 - 0.08), h, 0]))
}

function makeCart(x: number) {
  const cart = group([x, 0, LANE.z],
    box(1.9, 0.12, 1.6, C.orange, [0, 0.6, 0]),
    box(1.9, 0.35, 0.08, C.orange, [0, 0.8, -0.78]),
    box(1.9, 0.35, 0.08, C.orange, [0, 0.8, 0.78]),
    box(0.08, 0.35, 1.6, C.orange, [-0.93, 0.8, 0]),
    box(0.08, 0.35, 1.6, C.orange, [0.93, 0.8, 0]),
    box(1.7, 0.24, 1.2, C.dark, [0, 0.4, 0]),
    box(0.1, 0.12, 0.7, C.white, [0.88, 0.42, 0]))
  for (const wx of [-0.6, 0.6]) for (const wz of [-0.65, 0.65]) {
    const tyre = cylinder(WHEEL, WHEEL, 0.14, C.black)
    tyre.rotation.x = Math.PI / 2
    cart.add(group([wx, WHEEL, wz], tyre, box(0.34, 0.07, 0.17, C.grey)))
  }
  return tag('helper', cart)
}
/** Moves a cart along its lane, wheels turning. */
function roll(cart: THREE.Group, x: number) {
  cart.position.x = x
  for (const part of cart.children) if (part instanceof THREE.Group) part.rotation.z = -x / WHEEL
}

const cone = (color: number, at?: [number, number, number]) => solid(new THREE.ConeGeometry(0.32, 0.5, 32), color, at)

/** Everything that only stands there. */
function workshop() {
  const g = tag('ground', group([0, 0, 0]))
  // Floor markings: the cart lane, its stop, the robot's safety circle
  for (const z of [-1, 1]) g.add(box(9.6, 0.02, 0.07, C.white, [0.9, 0.01, LANE.z + z]))
  for (const x of [-1.15, 1.15]) g.add(box(0.09, 0.03, 1.7, C.orange, [LANE.stop + x, 0.015, LANE.z]))
  g.add(cylinder(1.36, 1.36, 0.02, C.orange, [0, 0.01, 0], 48), cylinder(1.26, 1.26, 0.03, C.grey, [0, 0.015, 0], 48))

  // Deliveries
  g.add(tag('rock', group([0, 0, 0],
    box(1.7, 0.07, 1.5, CARDBOARD, [-4.8, 0.2, -0.4]),
    ...[-0.6, 0, 0.6].map((z) => box(1.7, 0.16, 0.16, CARDBOARD, [-4.8, 0.08, z - 0.4])),
    box(0.78, 0.6, 0.66, CARDBOARD, [-5.2, 0.54, -0.6]),
    box(0.78, 0.6, 0.66, C.white, [-4.38, 0.54, -0.3]),
    box(0.62, 0.45, 0.55, CARDBOARD, [-5.15, 1.07, -0.55]))))
  return g
}

export function makeArm(): Sim {
  const root = group([0, 0, 0])
  const length = EDGE.right - EDGE.left
  root.add(tag('ground', box(length, 0.3, 7.4, C.grey, [MIDDLE, -0.15, 0])), workshop())

  // Conveyor, from one edge of the floor to the other
  const slats: THREE.Object3D[] = []
  root.add(
    box(length - 0.1, 0.22, 1.1, C.dark, [MIDDLE, 0.78, BELT.z]),
    tunnel(EDGE.left + 0.5, BELT.z, [1, 0.95, 1.3], 1, 0.7),
    tunnel(EDGE.right - 0.5, BELT.z, [1, 0.95, 1.3], -1, 0.7))
  for (let i = 0; i < 6; i++) root.add(box(0.2, 0.68, 0.9, C.white, [EDGE.left + 0.4 + (i * (length - 0.8)) / 5, 0.34, BELT.z]))
  for (let i = 0; i < 26; i++) {
    const slat = box(0.07, 0.03, 1, C.grey, [0, 0.9, BELT.z])
    slats.push(slat)
    root.add(slat)
  }

  // Inspection camera above the belt. Its lamp turns orange for objects to take.
  const lamp = cylinder(0.1, 0.1, 0.1, C.white, [0, 2.62, 0])
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.5, 1.1, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }))
  beam.position.y = 1.46
  beam.layers.set(GLOW_LAYER)
  root.add(group([CAMERA, 0, BELT.z],
    box(0.16, 2.4, 0.16, C.dark, [0, 1.2, -0.72]),
    box(0.16, 2.4, 0.16, C.dark, [0, 1.2, 0.72]),
    box(0.2, 0.16, 1.6, C.dark, [0, 2.4, 0]),
    box(0.4, 0.34, 0.4, C.white, [0, 2.2, 0]),
    cylinder(0.12, 0.12, 0.12, C.black, [0, 2.0, 0]), lamp, beam))

  // Two carts take turns
  root.add(
    tunnel((SHED.left + SHED.exit) / 2, LANE.z, [SHED.exit - SHED.left, 1.6, 2.1], 1),
    tunnel(LANE.to, LANE.z, [2.4, 1.6, 2.1], -1))
  let cart = makeCart(LANE.stop)
  let next = makeCart(LANE.wait)
  root.add(cart, next)

  // Robot
  const fingers = [box(0.07, 0.36, 0.2, C.black), box(0.07, 0.36, 0.2, C.black)]
  const hand = group([0, 0, 0], cylinder(0.12, 0.12, 0.14, C.dark, [0, -0.31, 0]), box(1.04, 0.1, 0.22, C.dark, [0, -0.4, 0]), ...fingers)
  const wrist = group([FORE, 0, 0], cylinder(0.17, 0.17, 0.32, C.white, [0, -0.14, 0]), hand)
  const joint = (r: number, w: number, color: number) => {
    const c = cylinder(r, r, w, color)
    c.rotation.x = Math.PI / 2
    return c
  }
  const elbow = group([UPPER, 0, 0], joint(0.27, 0.56, C.dark), box(FORE, 0.28, 0.28, C.white, [FORE / 2, 0, 0]), wrist)
  const shoulder = group([0, SHOULDER, 0], joint(0.36, 0.7, C.dark), box(UPPER, 0.4, 0.4, C.orange, [UPPER / 2, 0, 0]), elbow)
  const base = group([0, 0, 0], cylinder(0.5, 0.62, 0.7, C.orange, [0, 0.45, 0]), shoulder)
  root.add(tag('robot', group([0, 0, 0], cylinder(0.85, 0.95, 0.2, C.dark, [0, 0.1, 0]), base)))

  // Gripper position, in cylindrical coordinates around the base
  const theta = new Motor(0.9, 2.5, 7)
  const reach = new Motor(2.6, 2, 7)
  const height = new Motor(HOVER, 2.6, 10)
  /** Half the opening between the jaws. */
  let gap = 0.45
  let pause = 0
  let held: Item | null = null
  let items: Item[] = []
  let sorted = 0
  let spawned = 0
  let travel = 0
  let sinceSpawn = 0
  /** Seconds into the change of carts, or -1. */
  let swapping = -1
  /** Seconds into the arrival of the next empty cart, or -1. */
  let feeding = -1

  const tip = () => new THREE.Vector3(reach.value * Math.cos(theta.value), height.value, -reach.value * Math.sin(theta.value))
  const inCart = () => items.filter((i) => i.state === 'cart')

  function spawn(x: number) {
    const n = spawned++
    const isCone = n % 3 === 2
    // Past the arm, only cones are left.
    if (x > BELT.pick && !isCone) return
    const color = [C.orange, C.white, C.black, C.white][n % 4]
    const mesh = isCone ? cone(color)
      : n % 3 === 0 ? box(0.5, 0.5, 0.5, color) : cylinder(0.27, 0.27, 0.5, color)
    mesh.position.set(x, BELT.top, BELT.z)
    root.add(tag(isCone ? 'done' : 'target', mesh))
    const half = isCone ? 0.19 : n % 3 === 0 ? 0.25 : 0.27
    items.push({ mesh, cone: isCone, half, off: new THREE.Vector3(), rest: new THREE.Vector3(), fall: 0, state: 'belt' })
  }
  function remove(item: Item) {
    freeGeometry(item.mesh)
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
    near.off.copy(near.mesh.position).sub(at).setY(near.mesh.position.y + HANG - at.y)
    held = near
    pause = JAWS
  }
  function release() {
    if (!held) return
    const at = tip()
    const load = inCart().length
    const overCart = swapping < 0 && Math.abs(at.x - LANE.stop) < 1.1 && Math.abs(at.z - LANE.z) < 0.9
    if (overCart && load < SLOTS.length) {
      const [x, z] = SLOTS[load]
      held.off.copy(held.mesh.position).sub(cart.position).sub(held.rest.set(x, 0.92, z))
      cart.add(tag('done', held.mesh))
      held.state = 'cart'
      sorted++
      if (load + 1 === SLOTS.length) swapping = 0
    } else {
      held.state = 'loose'
      held.fall = 0
      const loose = items.filter((i) => i.state === 'loose')
      if (loose.length > 5) remove(loose[0])
    }
    held = null
    pause = JAWS
  }

  /** Lifts, swings over, then comes down. True once it has arrived. */
  function goTo(x: number, z: number, y: number, dt: number) {
    const goalTheta = Math.atan2(-z, x)
    const goalReach = Math.hypot(x, z)
    if (goalTheta !== theta.value || goalReach !== reach.value) {
      height.to(HOVER, dt)
      if (height.value > HOVER - 0.35) {
        theta.to(goalTheta, dt)
        reach.to(goalReach, dt)
      } else theta.speed = reach.speed = 0
      return false
    }
    height.to(y, dt)
    return height.value === y
  }

  function autopilot(dt: number) {
    if (pause > 0) return
    if (held) {
      const [x, z] = SLOTS[Math.min(inCart().length, SLOTS.length - 1)]
      if (swapping >= 0) { goTo(LANE.stop, LANE.z, HOVER, dt); return }
      if (goTo(LANE.stop + x, LANE.z + z, 0.92 + HANG, dt)) release()
      return
    }
    const ready = items.some((i) => i.state === 'belt' && !i.cone && Math.abs(i.mesh.position.x - BELT.pick) < 0.01)
    if (goTo(BELT.pick, BELT.z, ready ? BELT.top + HANG : HOVER, dt) && ready) grab()
  }

  const onBelt = (p: THREE.Vector3) => Math.abs(p.z - BELT.z) < 0.6
  const overShed = (p: THREE.Vector3, margin = 0) => p.x < SHED.exit + margin && p.z > SHED.back - margin && p.z < SHED.front + margin

  /** Stops for whatever the arm should take. Cones ride on to the far end. */
  function moveBelt(dt: number) {
    let step = dt * BELT.speed
    let seen: Item | undefined
    for (const item of items) {
      if (item.state !== 'belt') continue
      const { x } = item.mesh.position
      if (!item.cone && x <= BELT.pick) step = Math.min(step, BELT.pick - x)
      if (Math.abs(x - CAMERA) < 0.5) seen = item
    }
    beam.visible = !!seen
    lamp.material = mat(seen && !seen.cone ? C.orange : C.white)
    for (const item of [...items]) {
      const p = item.mesh.position
      if (item.state !== 'belt' && !(item.state === 'loose' && onBelt(p))) continue
      p.x += step
      if (p.x > BELT.end) remove(item)
    }
    travel += step
    sinceSpawn += step
    if (sinceSpawn >= BELT.gap) { sinceSpawn -= BELT.gap; spawn(BELT.start) }
    slats.forEach((slat, i) => { slat.position.x = EDGE.left + 0.2 + ((i * 0.53 + travel) % (26 * 0.53)) })
  }

  /** An empty cart rolls up from the back of the shed and stops just before the exit. */
  function feedCart(dt: number) {
    if (feeding < 0) return
    feeding += dt
    roll(next, LANE.from + (LANE.wait - LANE.from) * ease(feeding / FEED))
    if (feeding >= FEED) feeding = -1
  }

  /** The full cart leaves through the far tunnel, then the waiting one follows and takes its place. */
  function swapCarts(dt: number) {
    if (swapping < 0 || feeding >= 0) return
    swapping += dt
    roll(cart, LANE.stop + (LANE.to - LANE.stop) * ease(swapping / SWAP))
    roll(next, LANE.wait + (LANE.stop - LANE.wait) * ease((swapping - FOLLOW) / SWAP))
    if (swapping < SWAP + FOLLOW) return
    inCart().forEach(remove)
    ;[cart, next] = [next, cart]
    roll(next, LANE.from)
    swapping = -1
    feeding = 0
  }

  /** Anything dropped in the lane slides out of a cart's way. */
  function clearLane(dt: number) {
    for (const item of [...items]) {
      const p = item.mesh.position
      if (item.state !== 'loose' || p.y > SHED.roof || Math.abs(p.z - LANE.z) > 1.05) continue
      for (const c of swapping >= 0 ? [cart, next] : [next]) {
        if (Math.abs(p.x - c.position.x) < 1.25) p.x = toward(p.x, c.position.x + 1.25, dt * 4)
      }
      if (p.x > LANE.to) remove(item)
    }
  }

  function pose() {
    const dy = height.value + HAND - SHOULDER
    const d = clamp(Math.hypot(reach.value, dy), 0.4, UPPER + FORE - 0.01)
    const lift = Math.atan2(dy, reach.value) + Math.acos(clamp((UPPER ** 2 + d ** 2 - FORE ** 2) / (2 * UPPER * d), -1, 1))
    const bend = Math.acos(clamp((UPPER ** 2 + FORE ** 2 - d ** 2) / (2 * UPPER * FORE), -1, 1)) - Math.PI
    base.rotation.y = theta.value
    shoulder.rotation.z = lift
    elbow.rotation.z = bend
    wrist.rotation.z = -lift - bend
    // The hand turns back as the base turns, so objects keep square to the belt and the cart.
    hand.rotation.y = Math.PI / 2 - theta.value
    fingers[0].position.set(-gap - 0.035, -0.58, 0)
    fingers[1].position.set(gap + 0.035, -0.58, 0)
  }

  function update(dt: number, input: Input, auto: boolean) {
    moveBelt(dt)
    feedCart(dt)
    swapCarts(dt)
    clearLane(dt)
    if (auto) autopilot(dt)
    else {
      const before = [theta.value, reach.value, height.value]
      theta.run(-input.turn, dt, -Math.PI, Math.PI)
      height.run(input.lift, dt, 0.27, 2.4)
      const stretch = Math.sqrt((UPPER + FORE - 0.05) ** 2 - (height.value + HAND - SHOULDER) ** 2)
      reach.run(input.drive, dt, 1.3, Math.min(3.7, stretch))
      // The shed is solid.
      const at = tip()
      if (at.y < SHED.roof + 0.3 && overShed(at, 0.35)) {
        [theta, reach, height].forEach((motor, i) => { motor.value = before[i]; motor.speed = 0 })
      }
      if (input.act) { if (held) release(); else grab() }
    }
    pause = Math.max(0, pause - dt)
    gap = toward(gap, held ? held.half : height.value < 1.35 ? 0.36 : 0.45, dt * 0.7)
    const at = tip()
    for (const item of items) {
      const p = item.mesh.position
      item.off.multiplyScalar(Math.exp(-dt * 14))
      if (item.state === 'held') p.copy(at).add(item.off).setY(at.y - HANG + item.off.y)
      else if (item.state === 'cart') p.copy(item.rest).add(item.off)
      else if (item.state === 'loose') {
        item.fall += dt * 14
        const floor = onBelt(p) ? BELT.top : overShed(p) ? SHED.roof + 0.25 : 0.25
        p.y -= item.fall * dt
        if (p.y < floor) { p.y = floor; item.fall = 0 }
      }
    }
    pose()
  }
  for (let x = BELT.end - 0.4; x > BELT.start; x -= BELT.gap) {
    spawn(x)
    sinceSpawn = x - BELT.start
  }
  pose()

  const lamps = [
    makeLamp([1.2, 4.2, 0.6], 26, 9), makeLamp([CAMERA, 2, BELT.z + 0.9], 5, 4, 0xff8a5c),
    makeLamp([SHED.exit - 0.4, 1.3, LANE.z], 5, 3.5, 0xff8a5c), makeLamp([LANE.to - 0.5, 1.1, LANE.z], 5, 3.5, 0xff8a5c),
  ]
  root.add(...lamps)

  return {
    root, lamps, center: [0.9, 0.55, 0], view: [15.9, 10.8], update,
    gaze: () => ({ x: 0, z: 0, yaw: theta.value }),
    metrics: (auto) => [
      { id: 'sorted', value: sorted },
      { id: 'load', value: inCart().length, of: SLOTS.length },
      { id: 'angle', value: (theta.value * 180) / Math.PI, unit: '°' },
      { id: 'reach', value: reach.value, unit: ' m' },
      { id: 'status', value: !auto ? 'manual' : swapping >= 0 ? 'swapping' : held ? 'placing' : 'picking' },
    ],
  }
}
