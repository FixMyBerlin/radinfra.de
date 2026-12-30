import { maprouletteChallengeUrl } from '@components/links/maprouletteChallengeUrl'
import type { AnimationData } from './loadData'
import type { Campaign } from './sources/tasks'

export type CampaignWithChallenge = Campaign & { challengeId: number | null | undefined }

type Props = { campaigns: CampaignWithChallenge[]; headline: string; data: AnimationData }

/** The way from the picture to the mapping: every campaign with open tasks in this area. */
export const TaskList = ({ campaigns, headline, data }: Props) => {
  const rows = campaigns
    .map((campaign) => ({ ...campaign, count: Math.round(data.details.get(campaign.id) ?? 0) }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
  if (rows.length === 0) return null

  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="font-serif text-2xl font-semibold text-white">{headline}</h2>
      <p className="mt-1 max-w-prose">
        Jede Aufgabe verbessert die Daten zu einem Weg. In der Kampagne steht, was zu tun ist und
        wie du anfängst.
      </p>
      <ul className="mt-4 divide-y divide-teal-700 border-y border-teal-700">
        {rows.map(({ id, title, count, challengeId }) => {
          const url = maprouletteChallengeUrl(challengeId)
          return (
            <li key={id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
              <span className="w-16 text-right text-lg font-semibold text-white tabular-nums">
                {count.toLocaleString('de-DE')}
              </span>
              <a
                href={`/kampagnen/${id}`}
                className="min-w-56 flex-1 underline decoration-teal-400 underline-offset-4 hover:text-white hover:decoration-white"
              >
                {title}
              </a>
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-teal-200 underline decoration-teal-500 underline-offset-4 hover:text-white"
                >
                  In MapRoulette öffnen
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
