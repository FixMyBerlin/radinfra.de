import { titles, type FormatId } from './layout'

export const FONT = '"Source Sans 3 Variable", sans-serif'

type Context = CanvasRenderingContext2D
type HeadingLine = { text: string; y: number; font: string; muted: boolean }

/** Title and subtitle as single lines. The map starts at `bottom`. */
export const createHeading = (format: FormatId, title: string, subtitle: string) => {
  const context = document.createElement('canvas').getContext('2d')!
  const { y, width, size: maxSize } = titles[format]
  const { size, lines } = fitText(context, title, width, maxSize)
  const below = y + lines.length * size * 1.08

  const small = Math.max(30, Math.round(maxSize * 0.46))
  const smallFont = `400 ${small}px ${FONT}`
  context.font = smallFont
  const smallLines = subtitle ? wrapText(context, subtitle, width) : []
  return {
    lines: [
      ...lines.map((text, index): HeadingLine => {
        return { text, y: y + index * size * 1.08, font: `700 ${size}px ${FONT}`, muted: false }
      }),
      ...smallLines.map((text, index): HeadingLine => {
        return { text, y: below + index * small * 1.25, font: smallFont, muted: true }
      }),
    ],
    bottom: below + smallLines.length * small * 1.25,
  }
}

const wrapText = (context: Context, text: string, width: number) => {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word
    if (lines.length > 0 && context.measureText(longer).width <= width)
      lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

/** Two lines at most, then the text gets smaller. */
const fitText = (context: Context, text: string, width: number, maxSize: number) => {
  for (let size = maxSize; ; size -= 2) {
    context.font = `700 ${size}px ${FONT}`
    const lines = wrapText(context, text, width)
    const fits =
      lines.length <= 2 && lines.every((line) => context.measureText(line).width <= width)
    if (fits || size <= 24) return { size, lines }
  }
}
