import { z } from 'astro/zod'

// Usage policy: no search while typing, https://operations.osmfoundation.org/policies/nominatim/
const NOMINATIM = 'https://nominatim.openstreetmap.org/search'

export type Area =
  | { type: 'relation'; id: number }
  | { type: 'circle'; lng: number; lat: number; radius: number; name: string }

export const formatRadius = (radius: number) =>
  radius < 1000 ? `${radius} m` : `${(radius / 1000).toLocaleString('de-DE')} km`

const PlaceSchema = z.object({
  osm_type: z.string().optional(),
  osm_id: z.number().optional(),
  name: z.string().default(''),
  display_name: z.string(),
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  type: z.string().optional(),
})
export type Place = z.infer<typeof PlaceSchema>

export const searchPlaces = async (query: string, signal: AbortSignal) => {
  const params = new URLSearchParams({
    format: 'jsonv2',
    'accept-language': 'de',
    q: query,
    countrycodes: 'de',
    limit: '10',
  })
  const response = await fetch(`${NOMINATIM}?${params}`, { signal })
  if (!response.ok) throw new Error(`Nominatim: ${response.status}`)
  return z.array(PlaceSchema).parse(await response.json())
}

/** TILDA knows administrative boundaries only, no postal codes or parks. */
export const isBoundary = (place: Place) =>
  place.osm_type === 'relation' && place.type === 'administrative' && place.osm_id !== undefined
