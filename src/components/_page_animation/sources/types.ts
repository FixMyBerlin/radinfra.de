export type LineCategory = {
  id: string
  label: string
  color: string
  /** Second variant of a color, striped in chart and legend. On the map both look the same. */
  dashed?: boolean
}

export const OTHERS = 'others'

/** Amount per category id: meters or number of tasks. */
export type Amounts = Map<string, number>

/**
 * Everything the animation needs to know about a data set.
 * A new data set (for example the CQI) is one more object of this type, see README.md.
 */
export type LineSource = {
  /** Name of the data set in the TILDA API. */
  dataset: 'bikelanes' | 'todos'
  /** From the category in the TILDA data to the one shown here; `undefined` leaves it out. */
  categoryOf: (id: string) => string | undefined
  /** Chart categories in animation order. What is left out counts for the category `OTHERS`. */
  arrange: (amounts: Amounts) => LineCategory[]
  /** `final` keeps the number of digits stable while the amount counts up. */
  format: (amount: number, final?: number) => string
  title: string
  subtitle: string
  /** Lines next to the total. */
  totalLabel: string[]
}
