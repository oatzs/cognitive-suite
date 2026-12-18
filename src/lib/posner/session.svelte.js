import { createSessionId } from '../sessionId.js'
import { LEVELS, TRIAL_COUNT } from './constants.js'
import { RULES, createTrial } from './rules.js'

export const windowMs = level => Math.max(120, 1300 - level * 80)

export class PosnerSession {
  phase = $state('cue')
  paused = $state(false)
  trial = $state.raw(null)
  feedback = $state('')
  level = $state(1)
  total = $state(0)
  correct = $state(0)
  secondsLeft = $state(0)
  timeouts = 0
  responseMs = 0
  streak = 0
  pausedMs = 0

  constructor(settings, onFinish, onFeedback) {
    this.settings = settings
    this.onFinish = onFinish
    this.onFeedback = onFeedback
    this.rules = RULES.filter(rule => settings.rules.includes(rule.id))
    this.level = settings.level
    this.peak = settings.level
    this.startedAt = Date.now()
    this.start = performance.now()
    this.limit = settings.mode === 'time' ? settings.minutes * 60000 : Infinity
    this.nextTrial()
  }

  // Deadlines use active time throughout, including during cue and feedback.
  elapsed() {
    return (this.paused ? this.pauseStart : performance.now()) - this.start - this.pausedMs
  }

  schedule() {
    const now = this.elapsed()
    let delay = this.deadline - now
    if (Number.isFinite(this.limit)) {
      const remaining = this.limit - now
      if (remaining <= 0) return this.finish()
      this.secondsLeft = Math.ceil(remaining / 1000)
      delay = Math.min(delay, remaining - (this.secondsLeft - 1) * 1000)
    }
    this.timer = setTimeout(() => {
      const elapsed = this.elapsed()
      if (elapsed >= this.limit) this.finish()
      else if (elapsed < this.deadline) this.schedule()
      else if (this.phase === 'cue') this.setPhase('response', windowMs(this.level))
      else if (this.phase === 'response') this.answer(null)
      else if (this.total === TRIAL_COUNT && this.settings.mode === 'trials') this.finish()
      else this.nextTrial()
    }, Math.ceil(delay))
  }

  setPhase(phase, duration) {
    clearTimeout(this.timer)
    this.phase = phase
    this.phaseStart = this.elapsed()
    this.deadline = this.phaseStart + duration
    this.schedule()
  }

  nextTrial() {
    const rule = this.rules[Math.floor(Math.random() * this.rules.length)]
    this.trial = {
      rule,
      ...createTrial(rule.id),
      inverted: this.settings.inversion && Math.random() < 0.22,
      offset: this.settings.peripheral ? Math.random() * 2 - 1 : 0,
      leftPosition: this.settings.peripheral ? Math.random() : 0.5,
      rightPosition: this.settings.peripheral ? Math.random() : 0.5,
    }
    this.setPhase('cue', 1250)
  }

  togglePause() {
    if (this.phase === 'done') return
    if (this.paused) {
      this.pausedMs += performance.now() - this.pauseStart
      this.paused = false
      this.schedule()
    } else {
      if (this.elapsed() >= this.limit) return this.finish()
      clearTimeout(this.timer)
      this.pauseStart = performance.now()
      this.paused = true
    }
  }

  changeLevel(step) {
    const index = LEVELS.indexOf(this.level) + step
    this.level = LEVELS[index] ?? this.level
    this.peak = Math.max(this.peak, this.level)
    this.streak = 0
  }

  answer(same) {
    if (this.paused || this.phase !== 'response') return
    const now = this.elapsed()
    if (now >= this.limit) return this.finish()
    const timeout = same === null || now >= this.deadline
    const correct = !timeout && same === (this.trial.same !== this.trial.inverted)
    if (timeout) this.timeouts++
    else this.responseMs += now - this.phaseStart
    this.total++
    if (correct) this.correct++
    this.streak = correct ? Math.max(0, this.streak) + 1 : Math.min(0, this.streak) - 1

    const { progression, up, down } = this.settings
    if (progression === 'adaptive') {
      if (this.streak >= up) this.changeLevel(1)
      if (this.streak <= -down) this.changeLevel(-1)
    } else if (progression === 'normal' && this.streak <= -3) {
      this.changeLevel(-1)
    }

    this.feedback = timeout ? 'Too slow' : correct ? 'Correct' : 'Incorrect'
    this.setPhase('feedback', 520)
    this.onFeedback(correct)
  }

  finish() {
    if (this.phase === 'done') return
    this.dispose()
    if (!this.total) return this.onFinish(null)

    const { mode, progression, level } = this.settings
    const elapsed = Math.min(this.limit, this.elapsed())
    const endedEarly = mode === 'trials' ? this.total < TRIAL_COUNT : elapsed < this.limit
    if (!endedEarly && progression === 'normal' && this.correct / this.total >= 0.91) this.changeLevel(1)
    const end = Math.max(Date.now(), this.startedAt)
    const responses = this.total - this.timeouts
    this.onFinish({
      sessionId: createSessionId(),
      startedAt: new Date(this.startedAt).toISOString(),
      completedAt: new Date(end).toISOString(),
      durationSec: Math.min(end - this.startedAt, Math.round(elapsed)) / 1000,
      mode,
      progression,
      startingLevel: level,
      endingLevel: this.level,
      peakLevel: this.peak,
      totalAnswers: this.total,
      correctCount: this.correct,
      timeouts: this.timeouts,
      averageResponseTimeMs: responses ? Math.round(this.responseMs / responses) : 0,
      endedEarly,
    })
  }

  dispose() {
    clearTimeout(this.timer)
    this.phase = 'done'
  }
}
