import { metersPerUnit, worldDistance, type WorldPoint } from './mercator'

export type Line = {
  category: string
  points: WorldPoint[]
  /** Share of this line in the chart: meters or tasks. */
  amount: number
}

/** With the scale at the start of the line, good enough to compare lines of one area. */
export const lineMeters = (points: WorldPoint[]) =>
  worldLength(points) * metersPerUnit(points[0]![1])

const worldLength = (points: WorldPoint[]) => {
  let sum = 0
  for (let i = 1; i < points.length; i++) sum += worldDistance(points[i - 1]!, points[i]!)
  return sum
}

/** Points at equal distances along a line. */
export const resample = (points: WorldPoint[], count: number) => {
  const total = worldLength(points)
  const result: WorldPoint[] = []
  let segment = 1
  let before = 0
  for (let i = 0; i < count; i++) {
    const wanted = (total * i) / (count - 1)
    let length = worldDistance(points[segment - 1]!, points[segment]!)
    while (before + length < wanted && segment < points.length - 1) {
      before += length
      segment++
      length = worldDistance(points[segment - 1]!, points[segment]!)
    }
    const t = length === 0 ? 0 : Math.min(1, (wanted - before) / length)
    const a = points[segment - 1]!
    const b = points[segment]!
    result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return result
}

const POINTS_PER_PIECE = 14

/** Cuts a line into equal pieces that are not longer than `maxLength` (world units). */
export const splitLine = (points: WorldPoint[], maxLength: number) => {
  const count = Math.ceil(worldLength(points) / maxLength)
  if (count <= 1) return [points]
  const steps = POINTS_PER_PIECE - 1
  const all = resample(points, count * steps + 1)
  return Array.from({ length: count }, (_, i) => all.slice(i * steps, (i + 1) * steps + 1))
}
