import {afterEach, expect, test} from 'bun:test'

import {expectArrivals, forgetArrivals, useCollectionArrivals} from '../../src/lib/gallery/collectionArrivals.ts'

const ids = () => useCollectionArrivals.getState().places.map(place => place.id ?? null)
afterEach(forgetArrivals)
test('an import takes the room made for the dragged files over, in front of earlier ones, each of its places in the order of its files', () => {
  useCollectionArrivals.setState({dragged: 2})
  const [a, b] = expectArrivals(2)
  expect(useCollectionArrivals.getState().dragged).toBe(0)
  expect(ids()).toEqual([null, null])
  b('b')
  a('a')
  expect(ids()).toEqual(['a', 'b'])
  const [c] = expectArrivals(1)
  expect(ids()).toEqual([null, 'a', 'b'])
  c('c')
  expect(ids()).toEqual(['c', 'a', 'b'])
})
test('a place without a work is given up, while one that has its work keeps it', () => {
  const [a, b] = expectArrivals(2)
  a('a')
  b()
  expect(ids()).toEqual(['a'])
  a()
  a('other')
  expect(ids()).toEqual(['a'])
  forgetArrivals()
  expect(ids()).toEqual([])
  // Filling a place forgotten meanwhile changes nothing.
  b('b')
  expect(ids()).toEqual([])
})
