// @vitest-environment jsdom
import { mount, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CommunityLinks from '../src/lib/CommunityLinks.svelte'

describe('community links and project credits', () => {
  let component
  let target

  beforeEach(() => {
    target = document.createElement('div')
    document.body.append(target)
    component = mount(CommunityLinks, { target })
  })

  afterEach(async () => {
    if (component) await unmount(component)
    target.remove()
  })

  it('links the small Discord icon to its named community', () => {
    const links = [...target.querySelectorAll('nav a')]
    expect(links).toHaveLength(1)
    expect(links.map((link) => link.href)).toEqual([
      'https://discord.gg/brain',
    ])
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Mindbuilding Discord: discord.gg/brain',
    ])
    expect(links.every((link) => link.target === '_blank' && link.querySelector('svg'))).toBe(true)
  })

  it('links Download beside Credits to the Cognitive Suite repository', () => {
    const download = target.querySelector('footer > button + a')
    expect(download.textContent.trim()).toBe('Download')
    expect(download.href).toBe('https://github.com/oatzs/cognitive-suite')
    expect(download.target).toBe('_blank')
    expect(download.rel).toContain('noopener')
  })

  it('opens a keyboard-isolated credits dialog and closes it with the close button', () => {
    const trigger = target.querySelector('button[aria-haspopup="dialog"]')
    const dialog = target.querySelector('dialog')
    dialog.showModal = vi.fn()
    dialog.close = vi.fn()
    expect(trigger.textContent.trim()).toBe('Credits')
    trigger.click()
    expect(dialog.showModal).toHaveBeenCalledOnce()

    const trainerKey = vi.fn()
    document.addEventListener('keydown', trainerKey)
    try {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }))
      dialog.querySelector('a').dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }))
      expect(trainerKey).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('keydown', trainerKey)
    }
    dialog.querySelector('button[aria-label="Close credits"]').click()
    expect(dialog.close).toHaveBeenCalledOnce()
  })

  it('lists Discord first in Credits, followed by each original project and its source code', () => {
    const links = [...target.querySelectorAll('dialog a')]
    expect(links[0].textContent.trim()).toBe('discord.gg/brain')
    expect(links.map(link => link.href)).toEqual([
      'https://discord.gg/brain',
      'https://quad-box.netlify.app/',
      'https://github.com/soamsy/quad-box',
      'https://docct-cn5.pages.dev/',
      'https://github.com/SafEight/docct',
      'https://soamsy.github.io/Syllogimous-v3/',
      'https://github.com/soamsy/Syllogimous-v3',
      'https://ict-five-tau.vercel.app/',
      'https://github.com/oatzs/cognitive-suite/tree/main/public/ict',
      'https://turpenstein.github.io/POSNER/',
      'https://github.com/turpenstein/posner',
    ])
    expect(links.find(link => link.href.endsWith('/public/ict')).textContent).toContain('GitHub (suite copy)')
    for (const link of links) {
      expect(link.target).toBe('_blank')
      expect(link.rel).toContain('noopener')
    }
  })

  it('keeps credits closed during an active training session', async () => {
    await unmount(component)
    component = mount(CommunityLinks, { target, props: { locked: true } })
    expect(target.querySelector('button[aria-haspopup="dialog"]').disabled).toBe(true)
  })
})
