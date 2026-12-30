export const formats = {
  hoch: { label: 'Hoch', hint: '9:16', width: 1080, height: 1920 },
  post: { label: 'Post', hint: '4:5', width: 1080, height: 1350 },
  quer: { label: 'Quer', hint: '16:9', width: 1920, height: 1080 },
} as const
export type FormatId = keyof typeof formats

export const charts = {
  balken: { label: 'Balken' },
  ring: { label: 'Ring' },
} as const
export type ChartId = keyof typeof charts

type Rect = { x: number; y: number; width: number; height: number }

type Title = { x: number; y: number; width: number; align: 'left' | 'center'; size: number }

// Instagram and TikTok put their own buttons over the top, the bottom and the lower right of "hoch".
export const titles: Record<FormatId, Title> = {
  hoch: { x: 540, y: 180, width: 940, align: 'center', size: 72 },
  post: { x: 540, y: 52, width: 984, align: 'center', size: 56 },
  quer: { x: 90, y: 90, width: 600, align: 'left', size: 64 },
}

export type Layout = {
  width: number
  height: number
  chart:
    | { type: 'balken'; map: Rect; bar: Rect }
    | { type: 'ring'; x: number; y: number; inner: number; outer: number; map: number }
  legend: {
    x: number
    y: number
    width: number
    columns: 1 | 2
    rowHeight: number
    fontSize: number
  }
  /** Number with its label next to it; `y` is the top. */
  total: { x: number; y: number; align: 'left' | 'center'; size: number }
  /** Leads people to the website; `y` is the baseline. */
  invite: { x: number; y: number; align: 'right' | 'center'; size: number }
  credit: { x: number; y: number; align: 'left' | 'center'; size: number }
}

/** Middle of the map; the total stands there at the end. */
export const centerOf = (chart: Layout['chart']) =>
  chart.type === 'balken'
    ? { x: chart.map.x + chart.map.width / 2, y: chart.map.y + chart.map.height / 2 }
    : { x: chart.x, y: chart.y }

const ringOf = (x: number, y: number, outer: number) => {
  const inner = outer * 0.85
  return { type: 'ring' as const, x, y, outer, inner, map: inner * 0.95 }
}

type LayoutInput = { format: FormatId; chart: ChartId; legendRows: number; titleBottom: number }

export const createLayout = ({ format, chart, legendRows, titleBottom }: LayoutInput): Layout => {
  const { width, height } = formats[format]
  const isBar = chart === 'balken'

  if (format === 'quer') {
    const totalTop = Math.max(290, titleBottom + 30)
    const totalSize = 68
    const legendTop = totalTop + totalSize + 24
    const legendBottom = isBar ? 840 : 950
    const rowHeight = Math.min(50, (legendBottom - legendTop) / legendRows)
    const fontSize = Math.min(27, rowHeight * 0.72)
    return {
      width,
      height,
      chart: isBar
        ? {
            type: 'balken',
            // Wide areas run out of the picture on the right.
            map: { x: 720, y: 24, width: 1260, height: 826 },
            bar: { x: 90, y: 876, width: 1740, height: 84 },
          }
        : ringOf(1310, 500, 470),
      legend: {
        x: 90,
        y: legendTop,
        width: 600,
        columns: 1,
        rowHeight,
        fontSize,
      },
      total: { x: 90, y: totalTop, align: 'left', size: totalSize },
      invite: { x: 1830, y: 1034, align: 'right', size: 38 },
      credit: { x: 90, y: 1024, align: 'left', size: fontSize },
    }
  }

  // From the bottom up, so the map gets all the space that the other parts leave.
  const isTall = format === 'hoch'
  const margin = isTall ? 52 : 48
  // Few rows (tasks) have long names and get the full width.
  const columns = legendRows <= 8 ? 1 : 2
  const rowHeight = isTall ? 40 : 36
  const creditY = isTall ? 1622 : 1318
  const fontSize = isTall ? 27 : 26
  const inviteY = creditY - (isTall ? 50 : 42)
  const legendTop = inviteY - (isTall ? 70 : 60) - rowHeight * Math.ceil(legendRows / columns)
  const barHeight = isTall ? 80 : 72
  const totalSize = isTall ? 76 : 64
  const totalTop = legendTop - 22 - totalSize
  const barTop = totalTop - 24 - barHeight
  const mapTop = titleBottom + 12
  const radius = Math.min(width / 2 - margin, (totalTop - 24 - mapTop) / 2)

  return {
    width,
    height,
    chart: isBar
      ? {
          type: 'balken',
          // Wide areas run out of the picture on both sides.
          map: { x: -70, y: mapTop, width: width + 140, height: barTop - 28 - mapTop },
          bar: { x: margin, y: barTop, width: width - 2 * margin, height: barHeight },
        }
      : ringOf(width / 2, mapTop + radius, radius),
    legend: {
      x: margin,
      y: legendTop,
      width: width - 2 * margin,
      columns,
      rowHeight,
      fontSize,
    },
    total: { x: width / 2, y: totalTop, align: 'center', size: totalSize },
    invite: { x: width / 2, y: inviteY, align: 'center', size: isTall ? 44 : 42 },
    credit: { x: width / 2, y: creditY, align: 'center', size: fontSize },
  }
}
