import { OTHERS, type LineSource } from './types'

export type Campaign = { id: string; title: string }

const MAX_CATEGORIES = 8
// Pink is the TILDA color for campaigns; the others keep apart from each other on the dark stage.
const colors = ['#fda5e4', '#facc15', '#38bdf8', '#fb923c', '#a3e635', '#c084fc', '#2dd4bf']
const othersColor = '#94a3b8'

/** Open tasks of the campaigns. A line with several of them counts for each. */
export const createTasksSource = (campaigns: Campaign[]): LineSource => ({
  dataset: 'todos',
  categoryOf: (id) => (campaigns.some((campaign) => campaign.id === id) ? id : undefined),
  arrange: (amounts) => {
    const used = campaigns
      .filter(({ id }) => (amounts.get(id) ?? 0) > 0)
      .sort((a, b) => amounts.get(b.id)! - amounts.get(a.id)!)
    const shown = used.length > MAX_CATEGORIES ? used.slice(0, MAX_CATEGORIES - 1) : used
    const rest = used.length - shown.length
    const categories = shown.map(({ id, title }, index) => ({
      id,
      label: title,
      color: colors[index] ?? othersColor,
    }))
    if (rest === 0) return categories
    return [...categories, { id: OTHERS, label: `${rest} weitere Kampagnen`, color: othersColor }]
  },
  format: (amount) => Math.round(amount).toLocaleString('de-DE'),
  title: 'Offene Aufgaben',
  subtitle: 'So werden die Radinfrastruktur-Daten in OpenStreetMap besser',
  totalLabel: ['offene Aufgaben'],
})
