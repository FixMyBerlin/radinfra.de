import {
  angleOf,
  flightTime,
  INTRO,
  POINTS,
  TAIL_DELAY,
  type Scene,
  type SceneCategory,
  type Strand,
} from './createScene'
import { centerOf, titles } from './layout'
import { FONT } from './text'

const colors = {
  background: '#04110f',
  glow: '#07201d',
  text: '#f0fdfa',
  muted: '#9dbdb8',
  accent: '#fde047',
  track: 'rgba(204, 251, 241, 0.09)',
  outline: 'rgba(204, 251, 241, 0.28)',
  edge: 'rgba(4, 17, 15, 0.5)',
  ghost: 'rgba(153, 246, 228, 0.1)',
}

const CREDIT = 'Daten dank © OpenStreetMap-Mitwirkenden (ODbL) und tilda-geo.de'
const INVITE = { text: 'Hilf mit, die Daten zu verbessern:', website: 'radinfra.de' }

type Context = CanvasRenderingContext2D

export const createCanvas = ({ width, height }: { width: number; height: number }) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, context: canvas.getContext('2d')! }
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeCubicOut = (t: number) => 1 - (1 - t) ** 3
const easeCubicInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3)
const percent = (share: number, final: number) => {
  if (share > 0 && final < 0.0005) return '< 0,1 %'
  const digits = { maximumFractionDigits: 1, minimumFractionDigits: 1 }
  return `${(share * 100).toLocaleString('de-DE', digits)} %`
}

export const loadFonts = () =>
  Promise.all(['400', '600', '700'].map((weight) => document.fonts.load(`${weight} 40px ${FONT}`)))

/**
 * `draw(context, time)` depends on the time only, never on the frame before.
 * That is what makes scrubbing possible and the export free of dropped frames.
 */
export const createRenderer = (scene: Scene) => {
  const { layout, categories, duration } = scene
  const { chart } = layout
  const flight = flightTime(duration)

  const waiting = createWaitingLayer(scene)
  const finale = createWaitingLayer(scene)
  const stripes = createStripes()

  /** Share of a category that has arrived in the chart. */
  const landedShare = ({ strands, to }: SceneCategory, time: number) => {
    const index = strands.findIndex(({ departure }) => departure + flight > time)
    if (index >= 0) return { index, share: strands[index - 1]?.landed ?? 0 }
    // All lines of a category can be too short for the simplified picture.
    return { index: strands.length, share: strands.length > 0 || time >= to ? 1 : 0 }
  }

  /** A piece of the chart, from and to as share of the whole. */
  const slicePath = (context: Context, start: number, end: number) => {
    context.beginPath()
    if (chart.type === 'balken') {
      const { bar } = chart
      context.rect(bar.x + bar.width * start, bar.y, bar.width * (end - start), bar.height)
    } else {
      context.arc(chart.x, chart.y, chart.outer, angleOf(start), angleOf(end))
      context.arc(chart.x, chart.y, chart.inner, angleOf(end), angleOf(start), true)
      context.closePath()
    }
  }

  const drawChart = (context: Context, landed: { share: number }[], time: number) => {
    slicePath(context, 0, 1)
    context.fillStyle = colors.track
    context.fill()

    categories.forEach(({ start, share, color, dashed }, index) => {
      slicePath(context, start, start + share * landed[index]!.share)
      context.fillStyle = color
      context.fill()
      if (dashed) {
        context.fillStyle = stripes
        context.fill()
      }
    })

    context.strokeStyle = colors.background
    context.lineWidth = 2
    for (const { start, from } of categories) {
      if (start === 0 || time < from + flight) continue
      slicePath(context, start, start)
      context.stroke()
    }
  }

  const drawFlight = (
    context: Context,
    category: SceneCategory,
    firstIndex: number,
    time: number,
  ) => {
    const { strands } = category
    const resting = new Path2D()
    const shades = SHADES.map((shade) => ({
      color: shadeOf(category.color, shade),
      lines: new Path2D(),
      ribbons: new Path2D(),
    }))
    for (let index = firstIndex; index < strands.length; index++) {
      const strand = strands[index]!
      if (strand.departure >= time) {
        addLine(resting, strand.from)
        continue
      }
      const { lines, ribbons } = shades[shadeIndex(index)]!
      const { points, progress } = strandAt(strand, (time - strand.departure) / flight)
      if (strand.slot > Math.max(3, scene.mapLineWidth)) {
        addRibbon(ribbons, points, progress, scene.mapLineWidth, strand.slot)
      } else {
        addLine(lines, points)
      }
    }

    context.strokeStyle = category.color
    context.lineCap = 'round'
    context.lineJoin = 'round'

    context.lineWidth = scene.mapLineWidth
    context.stroke(resting)

    // Soft halo below, clean line above. It ends at the chart, or landed parts would glow, too.
    context.save()
    context.beginPath()
    if (chart.type === 'balken') context.rect(0, 0, layout.width, chart.bar.y)
    else context.arc(chart.x, chart.y, chart.inner, 0, 2 * Math.PI)
    context.clip()
    context.globalCompositeOperation = 'lighter'
    context.globalAlpha = 0.06
    context.lineWidth = scene.mapLineWidth + 5
    for (const { lines, ribbons } of shades) {
      context.stroke(lines)
      context.stroke(ribbons)
    }
    context.restore()

    context.lineWidth = Math.max(1.3, scene.mapLineWidth * 0.8)
    for (const { color, lines } of shades) {
      context.strokeStyle = color
      context.stroke(lines)
    }
    // A thin dark edge keeps wide neighbours apart
    context.lineWidth = 1
    context.strokeStyle = colors.edge
    for (const { color, ribbons } of shades) {
      context.fillStyle = color
      context.fill(ribbons)
      context.stroke(ribbons)
    }
  }

  const drawHeading = (context: Context, time: number) => {
    const { x, align } = titles[scene.format]
    context.globalAlpha = easeCubicOut(clamp(time / 0.7))
    context.textAlign = align
    context.textBaseline = 'top'
    for (const { text, y, font, muted } of scene.heading.lines) {
      context.fillStyle = muted ? colors.muted : colors.text
      context.font = font
      context.fillText(text, x, y)
    }
    context.globalAlpha = 1
  }

  const drawLegend = (context: Context, time: number) => {
    const { legend } = layout
    const rows = Math.ceil(categories.length / legend.columns)
    const gap = 48
    const columnWidth = (legend.width - gap * (legend.columns - 1)) / legend.columns
    const { fontSize } = legend
    const swatch = fontSize * 0.72
    context.textBaseline = 'middle'

    categories.forEach((category, index) => {
      const shown = easeCubicOut(clamp((time - category.from - flight * 0.8) / 0.45))
      if (shown === 0) return
      const x = legend.x + Math.floor(index / rows) * (columnWidth + gap)
      const y = legend.y + ((index % rows) + 0.5) * legend.rowHeight + (1 - shown) * 10
      const { share } = landedShare(category, time)

      context.globalAlpha = shown
      // The optical middle of the text is a bit above its line
      const swatchY = y - swatch / 2 - fontSize * 0.09
      context.fillStyle = category.color
      context.fillRect(x, swatchY, swatch, swatch)
      if (category.dashed) {
        context.fillStyle = stripes
        context.fillRect(x, swatchY, swatch, swatch)
      }

      context.textAlign = 'right'
      context.fillStyle = colors.text
      context.font = `600 ${fontSize}px ${FONT}`
      const right = x + columnWidth
      context.fillText(percent(category.share * share, category.share), right, y)
      const percentWidth = fontSize * 3.7
      if (legend.columns === 1) {
        context.fillStyle = colors.muted
        context.font = `400 ${fontSize}px ${FONT}`
        context.fillText(
          scene.source.format(category.amount * share, category.amount),
          right - percentWidth,
          y,
        )
      }

      context.textAlign = 'left'
      context.fillStyle = colors.text
      context.font = `400 ${fontSize}px ${FONT}`
      const labelWidth =
        columnWidth - swatch * 1.7 - percentWidth - (legend.columns === 1 ? fontSize * 4 : 0)
      context.fillText(category.label, x + swatch * 1.7, y, labelWidth)
    })
    context.globalAlpha = 1
  }

  const drawInvite = (context: Context) => {
    const { x, y, align, size } = layout.invite
    const text = `${INVITE.text} `
    context.font = `600 ${size}px ${FONT}`
    const textWidth = context.measureText(text).width
    const width = textWidth + context.measureText(INVITE.website).width
    const left = align === 'center' ? x - width / 2 : x - width

    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'
    context.fillStyle = colors.text
    context.fillText(text, left, y)
    context.fillStyle = colors.accent
    context.fillText(INVITE.website, left + textWidth, y)
  }

  const drawCredit = (context: Context) => {
    const { credit } = layout
    context.textAlign = credit.align
    context.textBaseline = 'middle'
    context.fillStyle = colors.text
    context.font = `400 ${credit.size}px ${FONT}`
    context.fillText(CREDIT, credit.x, credit.y)
  }

  const lastLanding = categories.at(-1)?.to ?? 0

  /** The map comes back in color at the end, so the last frame (and the picture) shows map and chart together. */
  const drawFinale = (context: Context, time: number) => {
    const shown = easeCubicInOut(clamp((time - lastLanding - 0.1) / 1.2))
    if (shown === 0) return
    context.globalAlpha = shown
    context.drawImage(finale(0), 0, 0)
    context.globalAlpha = 1
  }

  /** Counts up with the lines that have landed. */
  const drawTotal = (context: Context, landed: { share: number }[], time: number) => {
    const { x, y, align, size } = layout.total
    const { format, totalLabel } = scene.source
    const amount = categories.reduce((sum, { amount }, i) => sum + amount * landed[i]!.share, 0)
    const numberFont = `700 ${size}px ${FONT}`
    const labelSize = Math.max(26, size * 0.38)
    const labelFont = `400 ${labelSize}px ${FONT}`
    const gap = size * 0.25

    // Measured with the final number, so nothing moves while it counts.
    context.font = numberFont
    const numberWidth = context.measureText(format(scene.total)).width
    context.font = labelFont
    const labelWidth = Math.max(...totalLabel.map((line) => context.measureText(line).width))
    const left = align === 'center' ? x - (numberWidth + gap + labelWidth) / 2 : x
    const middle = y + size / 2

    context.globalAlpha = easeCubicOut(clamp((time - INTRO) / 0.6))
    context.textBaseline = 'middle'
    context.textAlign = 'right'
    context.fillStyle = colors.text
    context.font = numberFont
    context.fillText(format(amount, scene.total), left + numberWidth, middle)
    context.textAlign = 'left'
    context.font = labelFont
    totalLabel.forEach((line, index) =>
      context.fillText(
        line,
        left + numberWidth + gap,
        middle + (index - (totalLabel.length - 1) / 2) * labelSize * 1.15,
      ),
    )
    context.globalAlpha = 1
  }

  const draw = (context: Context, time: number) => {
    context.save()
    context.globalAlpha = 1
    drawBackground(context, scene)

    const intro = easeCubicInOut(clamp((time - 0.2) / (INTRO - 0.5)))
    context.globalAlpha = intro
    context.strokeStyle = colors.outline
    context.lineWidth = 2
    context.lineJoin = 'round'
    context.stroke(scene.outline)
    const waitingFrom = categories.findIndex(({ from }) => from > time)
    context.drawImage(waiting(waitingFrom === -1 ? categories.length : waitingFrom), 0, 0)
    context.globalAlpha = 1
    drawFinale(context, time)

    const landed = categories.map((category) => landedShare(category, time))
    drawChart(context, landed, time)
    categories.forEach((category, index) => {
      if (category.from <= time && landed[index]!.index < category.strands.length) {
        drawFlight(context, category, landed[index]!.index, time)
      }
    })

    drawTotal(context, landed, time)
    drawHeading(context, time)
    drawLegend(context, time)
    drawInvite(context)
    drawCredit(context)
    context.restore()
  }

  return { draw }
}

/** Lines that have not started yet. They stand still, so one bitmap per state is enough. */
const createWaitingLayer = ({ layout, categories, mapLineWidth }: Scene) => {
  const { canvas, context } = createCanvas(layout)
  let current = -1

  return (firstWaiting: number) => {
    if (current === firstWaiting) return canvas
    current = firstWaiting
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    const ghost = new Path2D()
    for (const { strands } of categories) {
      for (const strand of strands) addLine(ghost, strand.from)
    }
    context.strokeStyle = colors.ghost
    context.lineWidth = 1
    context.stroke(ghost)

    context.lineWidth = mapLineWidth
    for (const category of categories.slice(firstWaiting).toReversed()) {
      const path = new Path2D()
      for (const strand of category.strands) addLine(path, strand.from)
      context.strokeStyle = category.color
      context.stroke(path)
    }
    return canvas
  }
}

const SHADES = [-0.35, -0.18, 0, 0.15, 0.3]
/** Scattered, because a regular rotation reads as a pattern. */
const shadeIndex = (index: number) => (Math.imul(index + 1, 2654435761) >>> 16) % SHADES.length

/** Neighbours differ, so a dense stream still reads as single ways. */
const shadeOf = (color: string, amount: number) =>
  `color-mix(in srgb, ${color}, ${amount < 0 ? 'black' : 'white'} ${Math.abs(amount) * 100}%)`

const strandAt = ({ from, to, c1, c2 }: Strand, time: number) => {
  const points = new Float32Array(POINTS * 2)
  const progress = new Float32Array(POINTS)
  for (let i = 0; i < POINTS; i++) {
    const delay = (1 - i / (POINTS - 1)) * TAIL_DELAY
    const t = easeCubicInOut(clamp((time - delay) / (1 - TAIL_DELAY)))
    const s = 1 - t
    progress[i] = t
    for (let axis = i * 2; axis < i * 2 + 2; axis++) {
      points[axis] =
        s * s * s * from[axis]! +
        3 * s * s * t * c1[axis]! +
        3 * s * t * t * c2[axis]! +
        t * t * t * to[axis]!
    }
  }
  return { points, progress }
}

/** Rounds the corners: every point bends the line, the middle between two points lies on it. */
const curveThrough = (path: Path2D, pointAt: (i: number) => [number, number]) => {
  for (let i = 1; i < POINTS - 1; i++) {
    const [x, y] = pointAt(i)
    const [nextX, nextY] = pointAt(i + 1)
    path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
  }
  path.lineTo(...pointAt(POINTS - 1))
}

const addLine = (path: Path2D, points: Float32Array) => {
  path.moveTo(points[0]!, points[1]!)
  curveThrough(path, (i) => [points[i * 2]!, points[i * 2 + 1]!])
}

/** A line whose width grows point by point from map line to chart slot. */
const addRibbon = (
  path: Path2D,
  points: Float32Array,
  progress: Float32Array,
  mapWidth: number,
  slot: number,
) => {
  const left: [number, number][] = []
  const right: [number, number][] = []
  for (let i = 0; i < POINTS; i++) {
    const before = Math.max(0, i - 1) * 2
    const after = Math.min(POINTS - 1, i + 1) * 2
    const dx = points[after]! - points[before]!
    const dy = points[after + 1]! - points[before + 1]!
    const length = Math.hypot(dx, dy) || 1
    const half = (mapWidth + (slot - mapWidth) * progress[i]! ** 2) / 2
    const nx = (-dy / length) * half
    const ny = (dx / length) * half
    left.push([points[i * 2]! + nx, points[i * 2 + 1]! + ny])
    right.push([points[i * 2]! - nx, points[i * 2 + 1]! - ny])
  }
  right.reverse()
  path.moveTo(...left[0]!)
  curveThrough(path, (i) => left[i]!)
  path.lineTo(...right[0]!)
  curveThrough(path, (i) => right[i]!)
  path.closePath()
}

const drawBackground = (context: Context, { layout }: Scene) => {
  const { width, height, chart } = layout
  const { x, y } = centerOf(chart)
  const gradient = context.createRadialGradient(x, y, 0, x, y, Math.max(width, height) * 0.62)
  gradient.addColorStop(0, colors.glow)
  gradient.addColorStop(1, colors.background)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

const createStripes = () => {
  const size = 12
  const { canvas, context } = createCanvas({ width: size, height: size })
  context.strokeStyle = 'rgba(4, 17, 15, 0.45)'
  context.lineWidth = 4
  for (const shift of [-size, 0, size]) {
    context.moveTo(shift - 2, size + 2)
    context.lineTo(shift + size + 2, -2)
  }
  context.stroke()
  return context.createPattern(canvas, 'repeat')!
}
