import { DAY } from './orbits.ts'

export const START = Date.UTC(2027, 6, 16, 12)
export const MIN_TIME = Date.UTC(1000, 0, 1)
export const MAX_TIME = Date.UTC(3001, 0, 1) - 1
const intervals = [
  [1000, 'Real time'],
  [60000, '1 min'],
  [600000, '10 min'],
  [3600000, '1 hour'],
  [DAY / 4, '6 hours'],
  [DAY, '1 day'],
  [DAY * 3, '3 days'],
  [DAY * 7, '1 week'],
  [DAY * 30, '30 days'],
  [DAY * 90, '90 days'],
  [DAY * 365.25, '1 year'],
  [DAY * 365.25 * 5, '5 years'],
] as const
export const speeds = [-1, 1].flatMap((sign) =>
  Array.from(intervals, ([ms, label]) => ({
    rate: sign * ms,
    label: (sign < 0 ? '−' : '') + label + (ms === 1000 ? '' : ' / sec'),
  })).sort((a, b) => a.rate - b.rate),
)

export class SimulationClock {
  time = START
  playing = true
  speed = speeds.findIndex((s) => s.rate === DAY / 4)

  advance(seconds: number) {
    if (!this.playing) return
    this.time += seconds * speeds[this.speed].rate
    if (this.time < MIN_TIME || this.time > MAX_TIME) {
      this.time = Math.min(MAX_TIME, Math.max(MIN_TIME, this.time))
      this.playing = false
    }
  }
}
