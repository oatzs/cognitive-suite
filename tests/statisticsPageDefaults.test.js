// @vitest-environment jsdom
import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/gamedb', () => ({
  addImportedGames: vi.fn(),
  getAllCompletedGames: vi.fn().mockResolvedValue([
    {
      id: 1,
      status: 'completed',
      timestamp: new Date(2026, 0, 4, 12).getTime(),
      variant: 'dual',
      nBack: 2,
      elapsedSeconds: 60,
      total: { hits: 7, possible: 10, percent: 0.7 },
      scores: {},
    },
  ]),
}))

import StatisticsPage from '../src/lib/statistics/StatisticsPage.svelte'
import { getAllCompletedGames } from '../src/lib/gamedb'

describe('Statistics page defaults', () => {
  let component
  let target

  afterEach(async () => {
    if (component) await unmount(component)
    target?.remove()
    vi.clearAllMocks()
  })

  it('opens on Quad Box, Quad, All time, Quad N-back, and threshold score', async () => {
    target = document.createElement('div')
    document.body.append(target)
    component = mount(StatisticsPage, { target })

    await vi.waitFor(() => {
      const filters = [...target.querySelectorAll('.stats-control select')]
      expect(filters.map((select) => select.value)).toEqual([
        'quad-box',
        'quad-box:quad',
        'all',
      ])
    })

    const selectedProgressMode = target.querySelector('[aria-label="Progress mode"] [aria-pressed="true"]')
    expect(selectedProgressMode?.textContent).toBe('Quad N-back')
    expect(target.textContent).toContain('Quad N-back sessions only.')
    const measureTrigger = target.querySelector('[data-measure-trigger]')
    expect(measureTrigger?.textContent).toContain('Threshold score')

    measureTrigger.click()
    await tick()
    expect(target.querySelector('[data-measure-option="brainWorkshop"]')?.textContent).toContain('Brain Workshop')
    expect(target.querySelector('[data-measure-option="accuracy"]')).toBeNull()
  })

  it('shows trainer-specific lifetime cards and all six cards for all trainers', async () => {
    target = document.createElement('div')
    document.body.append(target)
    component = mount(StatisticsPage, { target })

    await vi.waitFor(() => expect(target.querySelector('[aria-label="Lifetime totals"]')).not.toBeNull())

    const lifetime = () => target.querySelector('[aria-label="Lifetime totals"]')
    expect(lifetime().textContent).toContain('Quad N-back')
    expect(lifetime().textContent).toContain('Dual N-back')
    expect(lifetime().textContent).not.toContain('DocCT')
    expect(lifetime().querySelectorAll('[data-lifetime-card]')).toHaveLength(2)

    const trainer = target.querySelector('.stats-control select')
    trainer.value = 'all'
    trainer.dispatchEvent(new Event('change', { bubbles: true }))
    await tick()

    expect(lifetime().textContent).toContain('DocCT')
    expect(lifetime().textContent).toContain('RRT')
    expect(lifetime().textContent).toContain('Quad N-back')
    expect(lifetime().textContent).toContain('Dual N-back')
    expect(lifetime().textContent).toContain('ICT')
    expect(lifetime().textContent).toContain('Posner')
    expect(lifetime().querySelectorAll('[data-lifetime-card]')).toHaveLength(6)
    expect(lifetime().querySelector('[data-lifetime-grid]').className).toContain('2xl:grid-cols-6')
    expect(target.querySelector('[data-testid="activity-lifetime-layout"]').className)
      .toContain('xl:grid-cols-[max-content_minmax(0,1fr)]')

    trainer.value = 'ict'
    trainer.dispatchEvent(new Event('change', { bubbles: true }))
    await tick()
    expect(lifetime().querySelectorAll('[data-lifetime-card]')).toHaveLength(1)
    expect(lifetime().querySelector('[data-lifetime-card="ict"]')).not.toBeNull()
    expect(target.querySelector('[data-measure-trigger]').textContent).toContain('Accuracy')
    target.querySelector('[data-measure-trigger]').click()
    await tick()
    expect(target.querySelector('[data-measure-option="fastestInterval"]')).not.toBeNull()
    expect(target.querySelector('[data-measure-option="adjusted"]')).toBeNull()
  })

  it('offers only Posner measures even before the first session', async () => {
    target = document.createElement('div')
    document.body.append(target)
    component = mount(StatisticsPage, { target })
    await vi.waitFor(() => expect(target.querySelector('[data-lifetime-grid]')).not.toBeNull())

    const trainer = target.querySelector('.stats-control select')
    trainer.value = 'posner'
    trainer.dispatchEvent(new Event('change', { bubbles: true }))
    await tick()
    expect(target.querySelector('[data-lifetime-card="posner"]').textContent).toContain('0 sessions')
    expect(target.querySelector('tbody').textContent).toContain('No completed sessions')
    const trigger = target.querySelector('[data-measure-trigger]')
    expect(trigger.textContent).toContain('Peak level')
    trigger.click()
    await tick()
    expect([...target.querySelectorAll('[data-measure-option]')].map((option) => option.dataset.measureOption))
      .toEqual(['peakLevel', 'accuracy', 'responseTime', 'sessions'])
  })

  it('shows Posner progression, timeouts and early endings in recent sessions', async () => {
    getAllCompletedGames.mockResolvedValueOnce([{
      id: 2, status: 'completed', timestamp: Date.now(), source: 'posner', mode: 'posner', variant: 'time',
      posner: {
        mode: 'time', durationSec: 25, progression: 'adaptive', startingLevel: 3, endingLevel: 4, peakLevel: 5,
        totalAnswers: 10, correctCount: 7, timeouts: 1, averageResponseTimeMs: 371, endedEarly: true,
      },
    }])
    target = document.createElement('div')
    document.body.append(target)
    component = mount(StatisticsPage, { target })
    await vi.waitFor(() => expect(target.querySelector('[data-lifetime-grid]')).not.toBeNull())

    const trainer = target.querySelector('.stats-control select')
    trainer.value = 'posner'
    trainer.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => expect(target.querySelector('[data-lifetime-card="posner"]')?.textContent).toContain('0m 25s'))
    expect(target.querySelector('[aria-label="Progress mode"] [aria-pressed="true"]').textContent).toBe('Timed')
    const recent = target.querySelector('tbody').textContent
    expect(recent).toContain('7/10 correct · adaptive progression · Level 3 → 4 (peak 5)')
    expect(recent).toContain('371ms response · 1 timeout · Ended early')
  })
})
