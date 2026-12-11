import { queryClient } from '@components/store/tanstackQuery'
import { useQuery } from '@tanstack/react-query'
import { z } from 'astro/zod'
import { useState } from 'react'
import { twJoin } from 'tailwind-merge'

// Public challenge endpoint, no login needed (https://maproulette.org/api/v3/openapi.json, `ChallengeDto.counts`)
// Closed tasks were removed by our weekly task upload and do not count.
const countsSchema = z.object({
  open: z.number(),
  resolved: z.number(),
  closed: z.number(),
  by_resolution: z.object({
    fixed: z.number(),
    not_an_issue: z.number(),
    already_fixed: z.number(),
    cant_complete: z.number(),
  }),
})
const challengeSchema = z.object({ counts: countsSchema })

const getProgress = async (url: string) => {
  const response = await fetch(url)
  const json = await response.json()

  const parsed = challengeSchema.safeParse(json)
  if (parsed.success === false) {
    console.error('ERROR parsing response', json, parsed)
    return undefined
  }
  return parsed.data.counts
}

type Props = { challengeId: number }
export const CampaignProgress = ({ challengeId }: Props) => {
  const [view, setView] = useState<'simple' | 'detailed'>('simple')

  const url = `https://maproulette.org/api/v3/challenges/${challengeId}`
  const {
    data: progress,
    error,
    isLoading,
  } = useQuery(
    {
      queryKey: ['progress', challengeId],
      queryFn: () => getProgress(url),
    },
    queryClient,
  )

  const total = progress ? progress.open + progress.resolved : undefined
  const byResolution = progress?.by_resolution

  const progressData = {
    simple: [
      {
        label: 'Erledigt',
        value: progress?.resolved ?? 0,
        bgColorClass: 'bg-teal-600',
        textColorClass: 'text-teal-50',
      },
      {
        label: 'Offen',
        value: progress?.open ?? 0,
        bgColorClass: 'bg-teal-950',
        textColorClass: 'text-teal-50',
      },
    ],
    detailed: [
      {
        label: 'Behoben',
        value: byResolution?.fixed ?? 0,
        bgColorClass: 'bg-teal-600',
        textColorClass: 'text-teal-50',
      },
      {
        label: 'Bereits behoben',
        value: byResolution?.already_fixed ?? 0,
        bgColorClass: 'bg-blue-500',
        textColorClass: 'text-blue-50',
      },
      {
        label: 'Kein Fehler',
        value: byResolution?.not_an_issue ?? 0,
        bgColorClass: 'bg-yellow-500',
        textColorClass: 'text-yellow-950',
      },
      {
        label: 'Zu schwierig',
        value: byResolution?.cant_complete ?? 0,
        bgColorClass: 'bg-red-500',
        textColorClass: 'text-red-50',
      },
      {
        label: 'Offen',
        value: progress?.open ?? 0,
        bgColorClass: 'bg-teal-950',
        textColorClass: 'text-teal-50',
      },
    ],
  }

  return (
    <figure
      className="not-prose leading-snug"
      onClick={() => {
        view === 'simple' ? setView('detailed') : setView('simple')
      }}
    >
      <figcaption className="sr-only">Kampagnenfortschritt</figcaption>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {(isLoading || error) && (
            <div className="min-h-5">
              {isLoading && <p>Kampagnenfortschritt: Lade Daten …</p>}
              {error && <p>Kampagnenfortschritt: Fehler beim Laden der Daten</p>}
            </div>
          )}
          {progressData[view].map(({ label, value, bgColorClass, textColorClass }) => {
            if (!total) return null
            return (
              <p
                key={label}
                className="flex items-center justify-center gap-1 font-sans"
                aria-hidden={true}
                aria-label={`${label}: ${value.toLocaleString('de-DE')} Aufgaben`}
              >
                {/* <div
                  className={twJoin('size-1.5 rounded-full', bgColorClass)}
                /> */}
                <span
                  className={twJoin(
                    'flex min-h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-serif text-xs font-semibold',
                    textColorClass,
                    bgColorClass,
                  )}
                >
                  {value.toLocaleString('de-DE')}
                </span>
                {label}
              </p>
            )
          })}
        </div>
        <div className="w-full rounded-sm bg-teal-700">
          <div className="flex h-5 w-full shrink justify-start overflow-clip rounded-sm">
            {progressData[view].map(({ label, value, bgColorClass }) => {
              if (!total) return null
              const relativeWidth = ((value / total) * 100).toFixed(2)
              return (
                <div
                  key={label}
                  style={{ width: `max(0px, ${relativeWidth}%)` }}
                  className={twJoin('h-5 first:min-w-0.5', bgColorClass)}
                  aria-label={`${label}: ${value} %`}
                />
              )
            })}
          </div>
        </div>
      </div>
    </figure>
  )
}
