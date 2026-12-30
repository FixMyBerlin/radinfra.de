import { queryClient } from '@components/store/tanstackQuery'
import { MapIcon, WrenchScrewdriverIcon } from '@heroicons/react/24/outline'
import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useMemo, useState } from 'react'
import { AreaForm } from './AreaForm'
import { ExportButtons } from './ExportButtons'
import { formatRadius, type Area } from './geo/area'
import { loadData, UnknownAreaError } from './loadData'
import {
  $animationParams,
  durations,
  parseParams,
  setChart,
  setDuration,
  setFormat,
  setTheme,
} from './params'
import { loadFonts } from './scene/createRenderer'
import { createScene } from './scene/createScene'
import { charts, formats, type ChartId, type FormatId } from './scene/layout'
import { bikelanesSource } from './sources/bikelanes.const'
import { createTasksSource } from './sources/tasks'
import { Stage } from './Stage'
import { TaskList, type CampaignWithChallenge } from './TaskList'
import { ChartIcon, Choice, FormatIcon, inputStyles, progressStyles, secondaryButton } from './ui'

/** The space after "in" does not break, so the name never starts a line without it. */
const titleOf = (topic: string, area: Area, name: string) => {
  if (area.type === 'relation') return `${topic} in\u00a0${name}`
  return `${name ? `${name}: ` : ''}${topic} im Umkreis von\u00a0${formatRadius(area.radius).replace(' ', '\u00a0')}`
}

type Props = { campaigns: CampaignWithChallenge[] }

const AnimationApp = ({ campaigns }: Props) => {
  const { theme, area, chart, format, duration } = parseParams(useStore($animationParams))
  const tasksSource = useMemo(() => createTasksSource(campaigns), [campaigns])
  const source = theme === 'aufgaben' ? tasksSource : bikelanesSource
  const [exporting, setExporting] = useState(false)
  // Own texts belong to one area and theme, the next one starts with its default title again.
  const [texts, setTexts] = useState<{ key: string; title?: string; subtitle?: string }>()

  const contentKey = JSON.stringify([theme, area])
  const { data, error, isFetching, refetch } = useQuery(
    {
      queryKey: ['animation', source.dataset, area],
      queryFn: async ({ signal }) => {
        const [data] = await Promise.all([loadData(source, area, signal), loadFonts()])
        return data
      },
      staleTime: Infinity,
      retry: (count, error) => !(error instanceof UnknownAreaError) && count < 1,
      refetchOnWindowFocus: false,
    },
    queryClient,
  )

  const textsOf = (all: typeof texts) => {
    const own = all?.key === contentKey ? all : undefined
    return {
      title: own?.title ?? (data ? titleOf(source.title, area, data.name) : ''),
      subtitle: own?.subtitle ?? source.subtitle,
    }
  }
  const { title, subtitle } = textsOf(texts)
  // A new scene takes too long for every key press.
  const drawn = textsOf(useDeferredValue(texts))
  const empty = data?.total === 0

  const scene = useMemo(
    () =>
      data && !empty
        ? createScene({
            source,
            data,
            format,
            chart,
            duration,
            title: drawn.title,
            subtitle: drawn.subtitle,
          })
        : undefined,
    [source, data, empty, format, chart, duration, drawn.title, drawn.subtitle],
  )

  return (
    <>
      <fieldset disabled={exporting} className="min-w-0">
        <legend className="sr-only">Gebiet</legend>
        <AreaForm area={area} name={data?.name} />
      </fieldset>

      <div className="mt-6 overflow-clip rounded-2xl bg-[#0a1f1c] shadow-2xl ring-1 ring-white/10 xl:grid xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 p-4 sm:p-6 xl:sticky xl:top-0 xl:self-start">
          {scene ? (
            <Stage
              key={`${contentKey}${chart}${format}${duration}`}
              scene={scene}
              paused={exporting}
            />
          ) : (
            <div
              role="status"
              className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 text-center"
            >
              {isFetching && (
                <>
                  <p>Daten werden geladen …</p>
                  <progress aria-label="Ladefortschritt" className={`${progressStyles} w-56`} />
                </>
              )}
              {!isFetching && error && (
                <>
                  <p className="max-w-sm text-lg text-balance text-white">
                    {error instanceof UnknownAreaError
                      ? 'Dieses Gebiet gibt es in unseren Daten nicht. Es gibt Bezirke, Gemeinden, Landkreise, Bundesländer und ganz Deutschland.'
                      : 'Die Daten für dieses Gebiet konnten nicht geladen werden.'}
                  </p>
                  {!(error instanceof UnknownAreaError) && (
                    <button type="button" className={secondaryButton} onClick={() => refetch()}>
                      Noch einmal versuchen
                    </button>
                  )}
                </>
              )}
              {empty && (
                <p className="max-w-sm text-lg text-balance text-white">
                  {theme === 'aufgaben'
                    ? 'Hier gibt es gerade keine offenen Aufgaben.'
                    : 'In diesem Gebiet ist keine Radinfrastruktur eingetragen.'}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 border-t border-white/10 bg-white/3 p-4 sm:p-6 xl:border-t-0 xl:border-l">
          <ExportButtons scene={scene} exporting={exporting} setExporting={setExporting} />
          <fieldset disabled={exporting} className="mt-7 min-w-0 space-y-7">
            <legend className="sr-only">Einstellungen</legend>
            <Choice
              legend="Welche Daten?"
              name="theme"
              value={theme}
              options={[
                {
                  value: 'radinfra',
                  label: 'Radinfrastruktur',
                  hint: 'Kilometer nach Führungsform',
                  icon: <MapIcon className="size-7 text-yellow-300" />,
                },
                {
                  value: 'aufgaben',
                  label: 'Offene Aufgaben',
                  hint: 'Was in den Daten noch fehlt',
                  icon: <WrenchScrewdriverIcon className="size-7 text-yellow-300" />,
                },
              ]}
              onChange={setTheme}
            />
            <Choice
              legend="Diagramm"
              name="chart"
              value={chart}
              options={(Object.keys(charts) as ChartId[]).map((value) => ({
                value,
                ...charts[value],
                icon: <ChartIcon type={value} />,
              }))}
              onChange={setChart}
            />
            <Choice
              legend="Format"
              name="format"
              value={format}
              options={(Object.keys(formats) as FormatId[]).map((value) => ({
                value,
                ...formats[value],
                icon: <FormatIcon {...formats[value]} />,
              }))}
              onChange={setFormat}
            />
            <Choice
              legend="Dauer"
              name="duration"
              value={duration}
              options={durations.map((value) => ({ value, label: `${value} s` }))}
              onChange={setDuration}
            />
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-white">
                Titel
                <input
                  className={`${inputStyles} mt-2 font-normal`}
                  value={title}
                  maxLength={90}
                  onChange={(event) =>
                    setTexts({ key: contentKey, subtitle, title: event.target.value })
                  }
                />
              </label>
              <label className="block text-sm font-semibold text-white">
                Untertitel
                <input
                  className={`${inputStyles} mt-2 font-normal`}
                  value={subtitle}
                  maxLength={90}
                  onChange={(event) =>
                    setTexts({ key: contentKey, title, subtitle: event.target.value })
                  }
                />
              </label>
            </div>
          </fieldset>
        </div>
      </div>
      {theme === 'aufgaben' && data && (
        <TaskList
          campaigns={campaigns}
          headline={titleOf('Aufgaben', area, data.name)}
          data={data}
        />
      )}
    </>
  )
}
export default AnimationApp
