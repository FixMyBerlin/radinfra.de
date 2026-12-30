import { createSearchParams } from '@components/store/createSearchParams'
import { z } from 'astro/zod'
import type { Area } from './geo/area'
import type { ChartId, FormatId } from './scene/layout'

export const $animationParams = createSearchParams({ links: false })

export const durations = [15, 20, 30] as const
export const radiusRange = { min: 500, max: 15_000, step: 100 }

const ParamsSchema = z.object({
  relation: z.coerce.number().int().positive().optional().catch(undefined),
  /** lat,lng,radius in meters */
  umkreis: z
    .string()
    .transform((value) => value.split(',').map(Number))
    .pipe(
      z.tuple([
        z.number().min(-85).max(85),
        z.number().min(-180).max(180),
        z.number().min(radiusRange.min).max(radiusRange.max),
      ]),
    )
    .optional()
    .catch(undefined),
  daten: z.enum(['radinfra', 'aufgaben']).default('radinfra').catch('radinfra'),
  ort: z.string().max(80).default('').catch(''),
  diagramm: z.enum(['balken', 'ring']).default('balken').catch('balken'),
  format: z.enum(['hoch', 'post', 'quer']).default('hoch').catch('hoch'),
  dauer: z.coerce
    .number()
    .refine((value) => durations.some((duration) => duration === value))
    .default(20)
    .catch(20),
})

/** Suggestions below the search; the first one is shown at the start. */
export const exampleAreas = [
  { id: 62405, name: 'Rostock' },
  { id: 62422, name: 'Berlin' },
  { id: 62782, name: 'Hamburg' },
  { id: 62578, name: 'Köln' },
  { id: 62649, name: 'Leipzig' },
  { id: 62428, name: 'München' },
  { id: 51477, name: 'Deutschland' },
] as const

export const parseParams = (raw: Record<string, string>) => {
  const { daten, relation, umkreis, ort, diagramm, format, dauer } = ParamsSchema.parse(raw)
  const area: Area = umkreis
    ? { type: 'circle', lat: umkreis[0], lng: umkreis[1], radius: umkreis[2], name: ort }
    : relation
      ? { type: 'relation', id: relation }
      : { type: 'relation', id: exampleAreas[0].id }
  return {
    theme: daten satisfies ThemeId,
    area,
    chart: diagramm satisfies ChartId,
    format: format satisfies FormatId,
    duration: dauer,
  }
}

/** Keeps the look when the area changes and the other way round. */
const update = (changes: Record<string, string>, remove: string[] = []) => {
  const next = { ...$animationParams.get(), ...changes }
  for (const key of remove) delete next[key]
  $animationParams.open(next)
}

export const setArea = (area: Area) => {
  if (area.type === 'relation') return update({ relation: String(area.id) }, ['umkreis', 'ort'])
  const umkreis = [area.lat.toFixed(5), area.lng.toFixed(5), Math.round(area.radius)].join(',')
  update({ umkreis, ort: area.name }, ['relation'])
}
export type ThemeId = 'radinfra' | 'aufgaben'
export const setTheme = (daten: ThemeId) => update({ daten })
export const setChart = (diagramm: ChartId) => update({ diagramm })
export const setFormat = (format: FormatId) => update({ format })
export const setDuration = (dauer: number) => update({ dauer: String(dauer) })
