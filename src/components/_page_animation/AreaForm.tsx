import { queryClient } from '@components/store/tanstackQuery'
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense, useState } from 'react'
import { formatRadius, isBoundary, searchPlaces, type Area, type Place } from './geo/area'
import { exampleAreas, radiusRange, setArea } from './params'
import { inputStyles, secondaryButton } from './ui'

const CircleMap = lazy(() => import('./CircleMap'))

const modes = [
  { value: 'relation', label: 'Verwaltungsgrenze' },
  { value: 'circle', label: 'Umkreis' },
] as const

const chipStyles =
  'inline-flex min-h-9 items-center rounded-full bg-white/5 px-3.5 text-teal-50 inset-ring inset-ring-white/10 focus-visible:outline-2 focus-visible:outline-yellow-300 aria-current:bg-yellow-300/10 aria-current:font-semibold aria-current:text-white aria-current:inset-ring-2 aria-current:inset-ring-yellow-300'

const relationIdOf = (text: string) =>
  // A bare number is more likely a postal code.
  Number(/^(?:.*\/relation\/|relation\/|r)(\d{2,})(?:[/?#].*)?$/i.exec(text.trim())?.[1]) ||
  undefined

const startCircle: Extract<Area, { type: 'circle' }> = {
  type: 'circle',
  lng: 12.1313,
  lat: 54.0887,
  radius: 2000,
  name: 'Rostock',
}

export const AreaForm = ({ area, name }: { area: Area; name: string | undefined }) => {
  const [mode, setMode] = useState(area.type)
  const [circle, setCircle] = useState(area.type === 'circle' ? area : startCircle)
  // "Back" in the browser brings another area, the form follows.
  const areaKey = JSON.stringify(area)
  const [shownKey, setShownKey] = useState(areaKey)
  if (shownKey !== areaKey) {
    setShownKey(areaKey)
    setMode(area.type)
    if (area.type === 'circle') setCircle(area)
  }
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')

  const { data, isFetching, isError } = useQuery(
    {
      queryKey: ['animation', 'places', query],
      queryFn: ({ signal }) => searchPlaces(query, signal),
      enabled: query !== '',
      staleTime: Infinity,
      retry: 1,
    },
    queryClient,
  )
  const places = mode === 'relation' ? data?.filter(isBoundary) : data?.slice(0, 5)

  const search = (event: React.FormEvent) => {
    event.preventDefault()
    const id = mode === 'relation' ? relationIdOf(text) : undefined
    if (id) setArea({ type: 'relation', id })
    else setQuery(text.trim())
  }

  const select = (place: Place) => {
    setQuery('')
    setText('')
    if (mode === 'relation') setArea({ type: 'relation', id: place.osm_id! })
    else setCircle({ ...circle, lng: place.lon, lat: place.lat, name: place.name })
  }

  return (
    <div className="rounded-2xl bg-teal-950/50 p-4 ring-1 ring-white/10 sm:p-5">
      <form onSubmit={search} className="flex flex-wrap items-stretch gap-3">
        <fieldset className="flex rounded-lg bg-white/5 p-1 max-sm:w-full">
          <legend className="sr-only">Form des Gebiets</legend>
          {modes.map(({ value, label }) => (
            <label
              key={value}
              className="relative flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-md px-4 text-sm font-semibold text-teal-100 hover:text-white has-checked:bg-white/15 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-yellow-300"
            >
              <input
                type="radio"
                name="area"
                className="sr-only"
                checked={mode === value}
                onChange={() => {
                  setMode(value)
                  setQuery('')
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex min-w-0 flex-1 basis-72">
          <div className="grid min-w-0 grow grid-cols-1 focus-within:relative">
            <input
              className={`${inputStyles} col-start-1 row-start-1 rounded-r-none py-2.5 pl-11 text-lg`}
              aria-label={
                mode === 'relation' ? 'Stadt, Landkreis oder Bundesland' : 'Ort als Mittelpunkt'
              }
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={
                mode === 'relation' ? 'Stadt, Landkreis oder Bundesland' : 'Ort als Mittelpunkt'
              }
              autoComplete="off"
            />
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none col-start-1 row-start-1 ml-3 size-5 self-center text-teal-200"
            />
          </div>
          <button
            type="submit"
            className={`${secondaryButton} rounded-l-none`}
            disabled={!text.trim() || isFetching}
          >
            Suchen
          </button>
        </div>
      </form>

      {mode === 'relation' && (
        <ul aria-label="Beispiele" className="mt-3 flex flex-wrap gap-2 text-sm">
          {area.type === 'relation' && name && !exampleAreas.some(({ id }) => id === area.id) && (
            <li>
              <span aria-current="true" className={chipStyles}>
                {name}
              </span>
            </li>
          )}
          {exampleAreas.map((example) => (
            <li key={example.id}>
              <button
                type="button"
                aria-current={area.type === 'relation' && area.id === example.id}
                onClick={() => setArea({ type: 'relation', id: example.id })}
                className={`${chipStyles} cursor-pointer hover:bg-white/10`}
              >
                {example.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div role="status" className="empty:hidden">
        {isFetching && <p className="mt-3 text-teal-200">Suche läuft …</p>}
        {isError && (
          <p className="mt-3 text-yellow-200">
            Die Ortssuche antwortet gerade nicht. Bitte versuche es gleich noch einmal.
          </p>
        )}
        {!isFetching && places?.length === 0 && (
          <p className="mt-3 text-yellow-200">
            Nichts gefunden für „{query}“.{' '}
            {mode === 'relation' &&
              'Prüfe die Schreibweise, nimm einen Umkreis oder füge den Link einer OSM-Relation ein.'}
          </p>
        )}
      </div>
      {places && places.length > 0 && (
        <ul className="mt-3 max-h-80 divide-y divide-white/10 overflow-auto rounded-lg bg-white/5 ring-1 ring-white/10">
          {places.map((place) => (
            <li key={`${place.osm_type}${place.osm_id}`}>
              <button
                type="button"
                onClick={() => select(place)}
                className="block w-full cursor-pointer px-4 py-2.5 text-left leading-snug hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
              >
                <span className="block font-semibold text-white">
                  {place.name || place.display_name}
                </span>
                <span className="block text-sm text-teal-200">{place.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {mode === 'circle' && (
        <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_18rem]">
          <Suspense fallback={<div className="h-72 rounded-lg bg-white/5" />}>
            <CircleMap circle={circle} onMove={(center) => setCircle({ ...circle, ...center })} />
          </Suspense>
          <div className="flex flex-col gap-5">
            <label className="block text-sm font-semibold text-white">
              <span className="flex items-baseline justify-between">
                Radius <span className="text-2xl">{formatRadius(circle.radius)}</span>
              </span>
              <input
                type="range"
                {...radiusRange}
                value={circle.radius}
                onChange={(event) => setCircle({ ...circle, radius: Number(event.target.value) })}
                className="mt-2 w-full accent-yellow-300"
              />
            </label>
            <label className="block text-sm font-semibold text-white">
              Name im Titel
              <input
                className={`${inputStyles} mt-2 font-normal`}
                value={circle.name}
                maxLength={80}
                onChange={(event) => setCircle({ ...circle, name: event.target.value })}
              />
            </label>
            <button
              type="button"
              className={`${secondaryButton} w-full`}
              onClick={() => setArea(circle)}
            >
              Umkreis übernehmen
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
