import type { MultiPolygon, Polygon } from 'geojson'
import type { Area } from './geo/area'
import { lineMeters, splitLine, type Line } from './geo/lines'
import { toWorld, type WorldPoint } from './geo/mercator'
import { OTHERS, type Amounts, type LineCategory, type LineSource } from './sources/types'

// PUBLIC_TILDA_URL points to a local TILDA, see README.md.
const API = `${import.meta.env.PUBLIC_TILDA_URL ?? 'https://tilda-geo.de'}/api/radinfra/animation`

/** tilda-geo/app/src/server/api/radinfra/getAnimationData.server.ts */
type ApiResponse = {
  name: string | null
  boundary: Polygon | MultiPolygon
  /** The amounts are exact, the lines are simplified to what a small map needs. */
  categories: { id: string; amount: number; lines: [lng: number, lat: number][][] }[]
}

export class UnknownAreaError extends Error {}

export type AnimationData = {
  name: string
  rings: WorldPoint[][]
  bbox: ReturnType<typeof bboxOf>
  lines: Line[]
  /** Chart categories, small ones merged. */
  categories: LineCategory[]
  /** For the chart categories. */
  amounts: Amounts
  total: number
  /** For every category of the source, nothing merged. */
  details: Amounts
}

export const loadData = async (source: LineSource, area: Area, signal: AbortSignal) => {
  const params = new URLSearchParams({ dataset: source.dataset })
  if (area.type === 'relation') params.set('relation', String(area.id))
  else params.set('circle', [area.lng, area.lat, area.radius].join(','))
  const response = await fetch(`${API}?${params}`, { signal })
  if (response.status === 404) throw new UnknownAreaError()
  if (!response.ok) throw new Error(`TILDA: ${response.status}`)
  const { name, boundary, categories: loaded } = (await response.json()) as ApiResponse

  const known = loaded.flatMap(({ id, amount, lines }) => {
    const category = source.categoryOf(id)
    return category && amount > 0 ? [{ category, amount, lines }] : []
  })
  const details: Amounts = new Map()
  for (const { category, amount } of known) add(details, category, amount)

  const categories = source.arrange(details)
  const shown = new Set(categories.map(({ id }) => id))
  const chartCategoryOf = (category: string) => (shown.has(category) ? category : OTHERS)
  const amounts: Amounts = new Map()
  for (const [category, amount] of details) add(amounts, chartCategoryOf(category), amount)

  const polygons = boundary.type === 'Polygon' ? [boundary.coordinates] : boundary.coordinates
  const rings = polygons.flat().map((ring) => ring.map((point) => toWorld([point[0]!, point[1]!])))
  const bbox = bboxOf(rings)
  // A long street would fly as one wide ribbon.
  const maxLength = Math.max(bbox.maxX - bbox.minX, bbox.maxY - bbox.minY) / 18

  // The lines of a category share its amount by their length.
  const lines = known.flatMap(({ category, amount, lines }) => {
    const strands = lines.flatMap((line) => splitLine(line.map(toWorld), maxLength))
    const meters = strands.map(lineMeters)
    const all = meters.reduce((sum, length) => sum + length, 0)
    return strands.map((points, index) => ({
      category: chartCategoryOf(category),
      points,
      amount: (amount * meters[index]!) / all,
    }))
  })

  return {
    name: area.type === 'circle' ? area.name : (name ?? ''),
    rings,
    bbox,
    lines,
    categories,
    amounts,
    total: [...amounts.values()].reduce((sum, amount) => sum + amount, 0),
    details,
  } satisfies AnimationData
}

const bboxOf = (rings: WorldPoint[][]) => {
  const bbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const [x, y] of rings.flat()) {
    bbox.minX = Math.min(bbox.minX, x)
    bbox.minY = Math.min(bbox.minY, y)
    bbox.maxX = Math.max(bbox.maxX, x)
    bbox.maxY = Math.max(bbox.maxY, y)
  }
  return bbox
}

const add = (amounts: Amounts, category: string, amount: number) =>
  amounts.set(category, (amounts.get(category) ?? 0) + amount)
