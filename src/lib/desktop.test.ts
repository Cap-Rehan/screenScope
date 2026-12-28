import { expect, test } from 'vitest'
import { progress } from './desktop'

test('camera holds at the comparison while the crop expands', () => {
  expect(progress(800, 1480, 800)).toEqual({ travel: 0, frame: 0 })
  expect(progress(400, 1080, 800)).toEqual({ travel: 0.5, frame: 0 })
  expect(progress(-340, 340, 800)).toEqual({ travel: 1, frame: 0.5 })
  expect(progress(-1080, -400, 800)).toEqual({ travel: 1.5, frame: 1 })
  expect(progress(-1600, -920, 800)).toEqual({ travel: 2, frame: 1 })
})
