import { resample } from '../geo/lines'
import { metersPerUnit, worldDistance, type WorldPoint } from '../geo/mercator'
import type { AnimationData } from '../loadData'
import type { LineCategory, LineSource } from '../sources/types'
import { centerOf, createLayout, type ChartId, type FormatId, type Layout } from './layout'
import { createHeading } from './text'

/** Points per strand. More make no visible difference. */
export const POINTS = 14

/** One piece of the network. It flies from the map to its own slot in the chart. */
export type Strand = {
  /** x, y per point; the last point leads the way. */
  from: Float32Array
  to: Float32Array
  /** Bezier control points per strand point. */
  c1: Float32Array
  c2: Float32Array
  /** Width in the chart, in proportion to its amount. */
  slot: number
  /** Share of the category that has landed once this strand has. */
  landed: number
  departure: number
}

export type SceneCategory = LineCategory & {
  amount: number
  share: number
  /** Where it begins, as share of the whole chart. */
  start: number
  from: number
  to: number
  strands: Strand[]
}

export type Scene = {
  format: FormatId
  layout: Layout
  title: string
  heading: ReturnType<typeof createHeading>
  source: LineSource
  total: number
  outline: Path2D
  mapLineWidth: number
  categories: SceneCategory[]
  duration: number
}

export type SceneOptions = {
  source: LineSource
  data: AnimationData
  format: FormatId
  chart: ChartId
  /** Seconds, whole clip. */
  duration: number
  title: string
  subtitle: string
}

export const INTRO = 1.8
const OUTRO = 3.2
/** Seconds one strand is in the air, for the 20 second clip. */
const FLIGHT = 1.5
export const flightTime = (duration: number) => (FLIGHT * duration) / 20
/** The tail of a strand leaves this share of the flight later than its head. */
export const TAIL_DELAY = 0.38

export const createScene = (options: SceneOptions): Scene => {
  const { source, data, duration } = options
  const used = data.categories
  const heading = createHeading(options.format, options.title, options.subtitle)
  const layout = createLayout({
    format: options.format,
    chart: options.chart,
    legendRows: Math.max(used.length, 1),
    titleBottom: heading.bottom,
  })
  const project = createProjection(layout, data)

  const outline = new Path2D()
  for (const ring of data.rings) {
    ring.forEach((point, index) => {
      const [x, y] = project(point)
      if (index === 0) outline.moveTo(x, y)
      else outline.lineTo(x, y)
    })
    outline.closePath()
  }

  // Big categories get more time, but a small one must still be readable.
  const flight = flightTime(duration)
  const weights = used.map(({ id }) => 0.35 + Math.sqrt(data.amounts.get(id)! / data.total))
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)
  const flowTime = duration - INTRO - OUTRO - flight

  const linesByCategory = Map.groupBy(data.lines, (line) => line.category)
  let start = 0
  let from = INTRO
  const categories = used.map((category, index): SceneCategory => {
    const amount = data.amounts.get(category.id)!
    const share = amount / data.total
    const window = (flowTime * weights[index]!) / weightSum
    const result: SceneCategory = {
      ...category,
      amount,
      share,
      start,
      from,
      to: from + window + flight,
      strands: createStrands({
        lines: linesByCategory.get(category.id) ?? [],
        project,
        layout,
        start,
        share,
        from,
        window,
      }),
    }
    start += share
    from += window
    return result
  })

  // Pixels per meter on the ground: dense networks get fine lines, a small circle gets bold ones.
  const { minX, minY, maxX } = data.bbox
  const pixelWidth = project([maxX, minY])[0] - project([minX, minY])[0]
  const pixelsPerMeter = pixelWidth / ((maxX - minX) * metersPerUnit(minY))
  return {
    format: options.format,
    layout,
    title: options.title,
    heading,
    source,
    total: data.total,
    outline,
    mapLineWidth: Math.min(5, Math.max(2.4, 1.2 + pixelsPerMeter * 9)),
    categories,
    duration,
  }
}

type Project = (point: WorldPoint) => WorldPoint

const createProjection = ({ chart }: Layout, { rings, bbox }: AnimationData): Project => {
  const { minX, minY, maxX, maxY } = bbox
  const middle: WorldPoint = [(minX + maxX) / 2, (minY + maxY) / 2]
  const center = centerOf(chart)
  const radiusOf = () =>
    rings.flat().reduce((max, [x, y]) => Math.max(max, Math.hypot(x - middle[0], y - middle[1])), 0)
  const scale =
    chart.type === 'balken'
      ? Math.min(chart.map.width / (maxX - minX), chart.map.height / (maxY - minY))
      : chart.map / radiusOf()
  return ([x, y]) => [center.x + (x - middle[0]) * scale, center.y + (y - middle[1]) * scale]
}

type StrandsInput = {
  lines: AnimationData['lines']
  project: Project
  layout: Layout
  start: number
  share: number
  from: number
  window: number
}

const createStrands = ({ lines, project, layout, start, share, from, window }: StrandsInput) => {
  const { chart } = layout
  const full = chart.type === 'balken' ? chart.bar.width : 2 * Math.PI * chart.outer
  const width = share * full
  const total = lines.reduce((sum, line) => sum + line.amount, 0)

  // Slots follow the position on the map, so the strands run side by side and do not cross.
  const middleAngle = angleOf(start + share / 2)
  const sortValue = ([x, y]: WorldPoint) => {
    if (chart.type === 'balken') return x
    const angle = Math.atan2(y - chart.y, x - chart.x) - middleAngle
    return Math.atan2(Math.sin(angle), Math.cos(angle))
  }

  const sorted = lines
    .map((line) => {
      const points = line.points.map(project)
      const middle = resample(points, 3)[1]!
      return { points, amount: line.amount, sort: sortValue(middle) }
    })
    .sort((a, b) => a.sort - b.sort)

  let before = 0
  return sorted.map((line): Strand => {
    const lineShare = line.amount / total
    const position = before + lineShare / 2
    before += lineShare

    let points = resample(line.points, POINTS)
    const target = targetOf(layout, start + share * position)
    // The end closer to the chart goes first.
    if (worldDistance(points[0]!, target.gate) < worldDistance(points.at(-1)!, target.gate)) {
      points = points.reverse()
    }

    const strand: Strand = {
      from: new Float32Array(POINTS * 2),
      to: new Float32Array(POINTS * 2),
      c1: new Float32Array(POINTS * 2),
      c2: new Float32Array(POINTS * 2),
      slot: width * lineShare,
      landed: before,
      departure: from + window * position,
    }
    points.forEach((point, i) => {
      const u = i / (POINTS - 1)
      const [c1, c2] = target.controls(point)
      strand.from.set(point, i * 2)
      strand.to.set(target.at(u), i * 2)
      strand.c1.set(c1, i * 2)
      strand.c2.set(c2, i * 2)
    })
    return strand
  })
}

/** Ring starts at 12 o'clock and runs clockwise. */
export const angleOf = (share: number) => share * 2 * Math.PI - Math.PI / 2

const targetOf = ({ chart }: Layout, share: number) => {
  if (chart.type === 'balken') {
    const { bar, map } = chart
    const x = bar.x + bar.width * share
    const fall = map.height * 0.42
    return {
      gate: [x, bar.y] as WorldPoint,
      at: (u: number): WorldPoint => [x, bar.y + bar.height * u],
      controls: ([px, py]: WorldPoint): [WorldPoint, WorldPoint] => [
        [px, py + (bar.y - py) * 0.35],
        [x, bar.y - fall],
      ],
    }
  }
  const angle = angleOf(share)
  const at = (radius: number): WorldPoint => [
    chart.x + Math.cos(angle) * radius,
    chart.y + Math.sin(angle) * radius,
  ]
  const gate = at(chart.inner)
  const inside = at(chart.inner * 0.45)
  return {
    gate,
    at: (u: number) => at(chart.inner + (chart.outer - chart.inner) * u),
    controls: ([px, py]: WorldPoint): [WorldPoint, WorldPoint] => [
      [px + (chart.x - px) * 0.35, py + (chart.y - py) * 0.35],
      inside,
    ],
  }
}
