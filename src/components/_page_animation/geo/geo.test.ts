import { expect, test } from 'bun:test'
import { lineMeters, resample, splitLine } from './lines'
import { toWorld } from './mercator'

test('lineMeters measures on the ground, not in Mercator', () => {
  // One degree of longitude at 52° north
  const length = lineMeters([toWorld([13, 52]), toWorld([14, 52])])
  expect(length).toBeCloseTo(68_536, -2)
})

test('resample keeps both ends', () => {
  const points = resample(
    [
      [0, 0],
      [1, 0],
      [1, 3],
    ],
    5,
  )
  expect(points).toEqual([
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
  ])
})

test('splitLine cuts long lines into connected pieces', () => {
  const pieces = splitLine(
    [
      [0, 0],
      [5, 0],
    ],
    2,
  )
  expect(pieces).toHaveLength(3)
  expect(pieces[0]!.at(-1)).toEqual(pieces[1]![0]!)
  expect(pieces[2]!.at(-1)).toEqual([5, 0])
})
