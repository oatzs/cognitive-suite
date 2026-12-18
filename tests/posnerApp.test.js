// @vitest-environment jsdom
import { mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PosnerApp from '../src/lib/posner/PosnerApp.svelte'
import { SETTINGS_KEY } from '../src/lib/posner/constants.js'

vi.mock('../src/lib/gamedb.js', () => ({ getPosnerHistory: async () => [] }))

describe('Posner trainer', () => {
  let component
  let target
  let onActiveChange
  let onSessionComplete
  const button = (text) => [...target.querySelectorAll('button')].find(el => el.textContent.trim().startsWith(text))
  const press = (code, repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', {code, repeat}))

  beforeEach(async () => {
    vi.useFakeTimers()
    const storage = new Map([[SETTINGS_KEY, JSON.stringify({ rules: ['physical'], sameKey: 'KeyF', diffKey: 'KeyJ', sound: false })]])
    vi.stubGlobal('localStorage', {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    })
    target = document.createElement('div')
    document.body.append(target)
    onActiveChange = vi.fn()
    onSessionComplete = vi.fn()
    component = mount(PosnerApp, {target, props: {onActiveChange, onSessionComplete}})
    await tick()
  })

  afterEach(async () => {
    await unmount(component)
    target.remove()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('switches between Classic, Advanced and all ten rules, and saves custom selections', async () => {
    const rules = [...target.querySelectorAll('dialog input.checkbox')]
    const selected = () => rules.filter(input => input.checked).map(input => input.value)
    const advanced = ['meaning', 'physical', 'category', 'part-whole', 'functional', 'color-property', 'antonyms', 'action-object']
    expect(rules).toHaveLength(10)
    expect(selected()).toEqual(['physical'])
    for (const [label, expected] of [
      ['Classic', ['meaning', 'physical']],
      ['Advanced', advanced],
      ['All rules', [...advanced, 'cross-sum', 'modulo']],
    ]) {
      button(label).click()
      await tick()
      expect(button(label).getAttribute('aria-pressed')).toBe('true')
      expect(selected()).toEqual(expected)
      expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)).rules).toEqual(expected)
    }
    rules[0].click()
    await tick()
    expect(target.querySelector('dialog [aria-pressed=true]')).toBeNull()
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)).rules).toEqual(selected())
  })

  it('uses saved keys and keeps the suite locked through pause and the pending save', async () => {
    let resolveSave
    onSessionComplete.mockReturnValue(new Promise(resolve => { resolveSave = resolve }))
    button('Start session').click()
    await tick()
    expect(onActiveChange.mock.calls).toEqual([[true]])
    expect(button('Settings')).toBeUndefined()
    vi.advanceTimersByTime(1350)
    await tick()
    const [left, right] = [...target.querySelectorAll('.pair div')].map(el => el.textContent.toUpperCase())
    press('KeyS')
    press('KeyJ', true)
    vi.advanceTimersByTime(100)
    press(left === right ? 'KeyF' : 'KeyJ')
    press('Escape')
    await tick()
    button('End session').click()
    await tick()
    expect(onSessionComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      totalAnswers: 1, correctCount: 1, averageResponseTimeMs: 200, endedEarly: true,
    }))
    expect(onActiveChange.mock.calls).toEqual([[true]])
    expect(button('Saving').disabled).toBe(true)
    resolveSave(true)
    await vi.advanceTimersByTimeAsync(0)
    await tick()
    expect(onActiveChange.mock.calls).toEqual([[true], [false]])
    button('Back to Posner').click()
    await tick()
    expect(button('Start session')).toBeDefined()
  })

  it('unlocks an unscored run without persisting or leaving active timers', async () => {
    press('Space')
    await tick()
    button('Pause').click()
    await tick()
    button('End session').click()
    await tick()
    vi.advanceTimersByTime(120000)
    expect(onActiveChange.mock.calls).toEqual([[true], [false]])
    expect(onSessionComplete).not.toHaveBeenCalled()
    expect(button('Start session')).toBeDefined()
  })

  it('reports failed saves and allows navigation after a touch response', async () => {
    onSessionComplete.mockRejectedValue(new Error('Database unavailable'))
    button('Start session').click()
    vi.advanceTimersByTime(1500)
    await tick()
    button('Same').click()
    press('KeyP')
    await tick()
    button('End session').click()
    await tick()
    await vi.advanceTimersByTimeAsync(0)
    expect(target.querySelector('[role=alert]').textContent).toContain('Could not save')
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
  })
})
