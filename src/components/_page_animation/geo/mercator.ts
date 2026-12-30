/** Web Mercator, scaled to 0…1 for the whole world; y grows to the south like tiles and canvas. */
export type WorldPoint = [x: number, y: number]

const EARTH_CIRCUMFERENCE = 40_075_016.686

export const toWorld = ([lng, lat]: readonly [number, number]): WorldPoint => {
  const sin = Math.sin((lat * Math.PI) / 180)
  return [lng / 360 + 0.5, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)]
}

/** Meters on the ground per world unit at this y. */
export const metersPerUnit = (y: number) => EARTH_CIRCUMFERENCE / Math.cosh(Math.PI * (1 - 2 * y))

export const worldDistance = (a: WorldPoint, b: WorldPoint) => Math.hypot(b[0] - a[0], b[1] - a[1])
