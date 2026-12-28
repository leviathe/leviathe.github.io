import { clamp, wrap } from './parts.ts'

export type Circle = [x: number, z: number, radius: number]
interface Options { limitX: number; limitZ: number; speed: number; turn: number; obstacles?: Circle[] }

/** Something that turns and drives on the ground plane. Heading 0 faces +x. */
export class Mover {
  x = 0
  z = 0
  heading = 0
  speed = 0
  /** Turning speed. Positive turns left. */
  spin = 0
  distance = 0
  options: Options
  constructor(options: Options) { this.options = options }

  step(dt: number, turn: number, drive: number) {
    const { limitX, limitZ, obstacles = [] } = this.options
    this.spin += (-turn * this.options.turn - this.spin) * Math.min(1, dt * 9)
    this.heading += this.spin * dt
    this.speed += (drive * this.options.speed - this.speed) * Math.min(1, dt * 5)
    const [oldX, oldZ] = [this.x, this.z]
    this.x += Math.cos(this.heading) * this.speed * dt
    this.z -= Math.sin(this.heading) * this.speed * dt
    for (const [ox, oz, r] of obstacles) {
      const [dx, dz] = [this.x - ox, this.z - oz]
      const d = Math.hypot(dx, dz) || 0.001
      if (d < r) { this.x = ox + (dx / d) * r; this.z = oz + (dz / d) * r }
    }
    this.x = clamp(this.x, -limitX, limitX)
    this.z = clamp(this.z, -limitZ, limitZ)
    this.distance += Math.hypot(this.x - oldX, this.z - oldZ)
  }

  away(x: number, z: number) { return Math.hypot(x - this.x, z - this.z) }

  /** Autopilot: how to turn and drive to reach a point, going round obstacles. */
  steer(x: number, z: number): { turn: number; drive: number } {
    let want = Math.atan2(this.z - z, x - this.x)
    for (const [ox, oz, r] of this.options.obstacles ?? []) {
      const d = this.away(ox, oz)
      if (d > r + 0.8 || Math.hypot(x - ox, z - oz) < r + 0.8 || d > this.away(x, z)) continue
      const side = wrap(want - Math.atan2(this.z - oz, ox - this.x))
      if (Math.abs(side) < 1.2) want += (side < 0 ? -1 : 1) * (1.4 - Math.abs(side))
    }
    const off = wrap(want - this.heading)
    return {
      turn: clamp(-off * 2.5, -1, 1),
      drive: Math.max(0, Math.cos(off)) ** 3 * Math.min(1, 0.35 + this.away(x, z) * 0.6),
    }
  }

  /** Compass bearing in degrees, with north at the back of the scene. */
  get bearing() { return (((90 - (this.heading * 180) / Math.PI) % 360) + 360) % 360 }
}
