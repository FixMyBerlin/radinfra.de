import { OTHERS, type LineSource } from './types'

// Names, colors and grouping follow the TILDA style "Führungsform details":
// tilda-geo/app/src/components/regionen/pageRegionSlug/mapData/mapDataSubcategories/subcat_bikelanes.const.ts
const groups = [
  {
    id: 'cycleway',
    label: 'Getrennter Radweg',
    color: '#174ed9',
    values: ['cycleway_isolated', 'cycleway_adjoiningOrIsolated', 'cycleway_adjoining'],
  },
  {
    id: 'footAndCyclewaySegregated',
    label: 'Getrennter Rad- und Gehweg',
    color: '#818cf8',
    values: [
      'footAndCyclewaySegregated_adjoiningOrIsolated',
      'footAndCyclewaySegregated_adjoining',
      'footAndCyclewaySegregated_isolated',
    ],
  },
  {
    id: 'cyclewayOnHighwayProtected',
    label: 'Geschützter Radfahrstreifen',
    color: '#7a0ff5',
    values: ['cyclewayOnHighwayProtected'],
  },
  {
    id: 'cyclewayOnHighway_exclusive',
    label: 'Radfahrstreifen',
    color: '#2dd4bf',
    values: ['cyclewayOnHighway_exclusive'],
  },
  {
    id: 'cyclewayOnHighway',
    label: 'Schutzstreifen',
    color: '#2dd4bf',
    dashed: true,
    values: [
      'cyclewayOnHighwayBetweenLanes',
      'cyclewayOnHighway_advisory',
      'cyclewayOnHighway_advisoryOrExclusive',
    ],
  },
  {
    id: 'bicycleRoad',
    label: 'Fahrradstraße (keine Kfz)',
    color: '#fb923c',
    values: ['bicycleRoad'],
  },
  {
    id: 'bicycleRoad_vehicleDestination',
    label: 'Fahrradstraße (Mischverkehr)',
    color: '#fb923c',
    dashed: true,
    values: ['bicycleRoad_vehicleDestination'],
  },
  {
    id: 'sharedBusLane',
    label: 'Gem. Fahrstreifen mit Bus',
    color: '#059669',
    values: ['sharedBusLaneBusWithBike', 'sharedBusLaneBikeWithBus'],
  },
  {
    id: 'sharedMotorVehicleLane',
    label: 'Gem. Fahrstreifen mit Kfz',
    color: '#059669',
    dashed: true,
    values: ['sharedMotorVehicleLane'],
  },
  {
    id: 'footAndCyclewayShared',
    label: 'Gemeinsamer Geh- & Radweg',
    color: '#e949ac',
    values: [
      'footAndCyclewayShared_adjoining',
      'footAndCyclewayShared_isolated',
      'footAndCyclewayShared_adjoiningOrIsolated',
    ],
  },
  {
    id: 'footwayBicycleYes',
    label: 'Gehweg mit Rad frei',
    color: '#f08ed5',
    dashed: true,
    values: [
      'pedestrianAreaBicycleYes',
      'footwayBicycleYes_isolated',
      'footwayBicycleYes_adjoiningOrIsolated',
      'footwayBicycleYes_adjoining',
    ],
  },
  {
    id: 'crossing',
    label: 'Markierung Kreuzungsbereich',
    color: '#748b82',
    values: ['crossing'],
  },
  {
    id: 'needsClarification',
    label: 'Führungsform unklar',
    color: '#b50382',
    dashed: true,
    values: ['needsClarification'],
  },
]

const others = { id: OTHERS, label: 'Weitere', color: '#94a3b8' }
/** Smaller categories have no visible segment and are merged. */
const MIN_SHARE = 0.005

const groupByCategory = new Map(
  groups.flatMap((group) => group.values.map((value) => [value, group.id] as const)),
)

const formatKilometers = (meters: number, final = meters) => {
  if (final < 1000) return `${Math.round(meters)} m`
  const digits = final < 10_000 ? 1 : 0
  const value = (meters / 1000).toLocaleString('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return `${value} km`
}

export const bikelanesSource: LineSource = {
  dataset: 'bikelanes',
  categoryOf: (id) => groupByCategory.get(id),
  arrange: (amounts) => {
    const total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0)
    const used = groups
      .filter(({ id }) => (amounts.get(id) ?? 0) > 0)
      .map(({ values: _values, ...category }) => category)
    const small = used.filter(({ id }) => amounts.get(id)! / total < MIN_SHARE)
    if (small.length < 2) return used
    return [...used.filter((category) => !small.includes(category)), others]
  },
  format: formatKilometers,
  title: 'Radinfrastruktur',
  totalLabel: ['Radinfrastruktur,', 'je Fahrtrichtung gezählt'],
  subtitle: 'nach Führungsform',
}
