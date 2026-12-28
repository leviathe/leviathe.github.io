import type { Group, Light } from 'three'

export type SceneId = 'arm' | 'sub' | 'rover' | 'home'

/** turn, drive and lift go from -1 to 1. act is true for a single step. */
export interface Input { turn: number; drive: number; lift: number; act: boolean }

export type MetricId =
  | 'sorted' | 'load' | 'angle' | 'reach' | 'depth' | 'heading' | 'speed' | 'corals'
  | 'distance' | 'slope' | 'samples' | 'steps' | 'room' | 'laundry' | 'carrying' | 'status'
export type WordId =
  | 'manual' | 'picking' | 'placing' | 'swapping' | 'cruising' | 'scanning' | 'driving' | 'drilling' | 'storing' | 'returning'
  | 'walking' | 'tidying' | 'kitchen' | 'bedroom' | 'living' | 'yes' | 'no'
export interface Metric { id: MetricId; value: number | WordId; unit?: string; of?: number }

export interface Sim {
  root: Group
  /** Lit in the dark theme only. */
  lamps: Light[]
  /** What the camera looks at, and how many world units must fit across and up. */
  center: [number, number, number]
  view: [width: number, height: number]
  update(dt: number, input: Input, auto: boolean): void
  metrics(auto: boolean): Metric[]
  /** Where the robot stands and looks. Yaw 0 faces +x. */
  gaze(): { x: number; z: number; yaw: number }
}
